/* Stage 3 — Firestore transport for room-code multiplayer, player codes and
   weekly points. All game rules live in src/games/roomLogic.ts and are
   re-applied inside Firestore transactions, so two clients can never both
   move / join / claim at once. Every failure is mapped to a clear MY/EN
   message; nothing here throws to the UI. */
import { signInAnonymously } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase.ts';
import {
  applyRoomMove,
  claimDisconnectWin,
  createRoom,
  forfeitRoom,
  generateRoomCode,
  isValidRoomCode,
  joinRoom,
  normalizeRoomCode,
  parsePlayerCode,
  playerCodeFor,
  requestRematch,
  type OnlineRoom,
  type RoomError,
  type RoomGame,
  type RoomMove,
  type RoomPlayer,
} from '../games/roomLogic.ts';
import type { Language } from '../types.ts';

export type OnlineErrorKind =
  | 'not-configured'
  | 'anonymous-disabled'
  | 'permission-denied'
  | 'not-found'
  | 'room-full'
  | 'already-in-room'
  | 'invalid-code'
  | 'network'
  | RoomError;

export interface OnlineFailure {
  ok: false;
  kind: OnlineErrorKind;
  messageMy: string;
  messageEn: string;
}

const MESSAGES: Record<string, { my: string; en: string }> = {
  'not-configured': {
    my: 'အွန်လိုင်းစနစ် မချိတ်ဆက်ရသေးပါ။',
    en: 'Online play is not configured yet.',
  },
  'anonymous-disabled': {
    my: 'ဧည့်သည်အဖြစ် အွန်လိုင်းဝင်ခွင့် မဖွင့်ရသေးပါ။ အကောင့်ဝင်ပြီး ကစားပါ၊ သို့မဟုတ် Admin ကို Firebase တွင် Anonymous sign-in ဖွင့်ခိုင်းပါ။',
    en: 'Guest online sign-in is not enabled yet. Please sign in with an account, or ask the admin to enable Anonymous sign-in in Firebase.',
  },
  'permission-denied': {
    my: 'Firestore Rules က ခွင့်မပြုသေးပါ။ Admin က နောက်ဆုံး firestore.rules ကို Firebase Console တွင် Publish လုပ်ရန် လိုပါသည်။ (FIREBASE_RULES_SETUP.md ကြည့်ပါ)',
    en: 'Firestore Rules do not allow this yet. The admin must publish the latest firestore.rules in the Firebase Console (see FIREBASE_RULES_SETUP.md).',
  },
  'not-found': {
    my: 'အခန်းကုဒ် မတွေ့ပါ။ ကုဒ်မှန်မမှန် ပြန်စစ်ပါ။',
    en: 'Room code not found. Please check the code.',
  },
  'room-full': {
    my: 'ဤအခန်းတွင် ကစားသမား ပြည့်နေပါပြီ။',
    en: 'This room is already full.',
  },
  'already-in-room': {
    my: 'သင် ဤအခန်းထဲတွင် ရှိနေပြီးသားပါ။',
    en: 'You are already in this room.',
  },
  'invalid-code': {
    my: 'ကုဒ်ပုံစံ မမှန်ပါ။ အက္ခရာ/ဂဏန်း ၆ လုံး ထည့်ပါ။',
    en: 'Invalid code format. Enter the 6-character code.',
  },
  'not-your-turn': { my: 'ပြိုင်ဘက်အလှည့်ပါ။ စောင့်ပါ။', en: "It is your opponent's turn." },
  'invalid-move': { my: 'ဤအကွက် ရွေ့၍ မရပါ။', en: 'That move is not allowed.' },
  'already-submitted': { my: 'ရွေးချယ်ပြီးပါပြီ။ ပြိုင်ဘက်ကို စောင့်ပါ။', en: 'Already chosen — waiting for your opponent.' },
  'already-finished': { my: 'ပွဲပြီးဆုံးသွားပါပြီ။', en: 'This match has finished.' },
  'not-playing': { my: 'ပွဲ မစရသေးပါ။', en: 'The match has not started yet.' },
  'not-in-room': { my: 'သင် ဤအခန်းတွင် မရှိပါ။', en: 'You are not in this room.' },
  'opponent-online': {
    my: 'ပြိုင်ဘက် အွန်လိုင်းတွင် ရှိနေသေးသည်။',
    en: 'Your opponent is still online.',
  },
  network: {
    my: 'အင်တာနက် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်။ ပြန်စမ်းပါ။',
    en: 'Network problem. Please try again.',
  },
};

export function onlineFailure(kind: OnlineErrorKind): OnlineFailure {
  const m = MESSAGES[kind] || MESSAGES.network;
  return { ok: false, kind, messageMy: m.my, messageEn: m.en };
}

export function failureText(f: OnlineFailure, lang: Language): string {
  return lang === 'my' ? f.messageMy : f.messageEn;
}

function mapFirebaseError(error: any): OnlineFailure {
  const code = String(error?.code || '');
  if (code.includes('permission-denied')) return onlineFailure('permission-denied');
  if (code.includes('operation-not-allowed')) return onlineFailure('anonymous-disabled');
  if (code.includes('not-found')) return onlineFailure('not-found');
  return onlineFailure('network');
}

/** Current Firebase uid, signing in anonymously for guests when needed. */
export async function ensureOnlineUid(): Promise<{ ok: true; uid: string } | OnlineFailure> {
  if (!isFirebaseConfigured || !db || !auth) return onlineFailure('not-configured');
  if (auth.currentUser) return { ok: true, uid: auth.currentUser.uid };
  try {
    const cred = await signInAnonymously(auth);
    return { ok: true, uid: cred.user.uid };
  } catch (error) {
    return mapFirebaseError(error);
  }
}

/* Room doc shape in Firestore: state is a JSON string because Firestore
   does not support nested arrays (Connect 4 board). */
interface RoomDoc {
  code: string;
  game: RoomGame;
  status: string;
  hostUid: string;
  players: RoomPlayer[];
  stateJson: string;
  winnerUid: string | null;
  finishReason: string | null;
  rematch: Record<string, boolean>;
  round: number;
  createdAtMs: number;
  updatedAtMs: number;
}

function roomToDoc(room: OnlineRoom): RoomDoc {
  return {
    code: room.code,
    game: room.game,
    status: room.status,
    hostUid: room.hostUid,
    players: room.players.map((p) => ({
      uid: p.uid,
      profileId: p.profileId,
      name: p.name,
      ...(p.avatarUrl && p.avatarUrl.length <= 2048 ? { avatarUrl: p.avatarUrl } : {}),
      lastSeenMs: p.lastSeenMs,
    })),
    stateJson: JSON.stringify(room.state),
    winnerUid: room.winnerUid,
    finishReason: room.finishReason,
    rematch: room.rematch,
    round: room.round,
    createdAtMs: room.createdAtMs,
    updatedAtMs: room.updatedAtMs,
  };
}

function docToRoom(data: RoomDoc): OnlineRoom {
  return {
    code: data.code,
    game: data.game,
    status: data.status as OnlineRoom['status'],
    hostUid: data.hostUid,
    players: Array.isArray(data.players) ? data.players : [],
    state: JSON.parse(data.stateJson),
    winnerUid: (data.winnerUid as OnlineRoom['winnerUid']) ?? null,
    finishReason: (data.finishReason as OnlineRoom['finishReason']) ?? null,
    rematch: data.rematch || {},
    round: data.round || 1,
    createdAtMs: data.createdAtMs || 0,
    updatedAtMs: data.updatedAtMs || 0,
  };
}

export interface RoomIdentity {
  profileId: string;
  name: string;
  avatarUrl?: string;
}

export async function createOnlineRoom(
  game: RoomGame,
  identity: RoomIdentity
): Promise<{ ok: true; room: OnlineRoom; uid: string } | OnlineFailure> {
  const authRes = await ensureOnlineUid();
  if (!authRes.ok) return authRes;
  const uid = authRes.uid;
  const host: RoomPlayer = { uid, ...identity, lastSeenMs: Date.now() };
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode();
    try {
      const room = await runTransaction(db!, async (tx) => {
        const ref = doc(db!, 'onlineRooms', code);
        const snap = await tx.get(ref);
        if (snap.exists()) throw new Error('CODE_TAKEN');
        const fresh = createRoom(code, game, host, Date.now());
        tx.set(ref, roomToDoc(fresh));
        return fresh;
      });
      return { ok: true, room, uid };
    } catch (error: any) {
      if (error?.message === 'CODE_TAKEN') continue;
      return mapFirebaseError(error);
    }
  }
  return onlineFailure('network');
}

export async function joinOnlineRoom(
  rawCode: string,
  identity: RoomIdentity
): Promise<{ ok: true; room: OnlineRoom; uid: string } | OnlineFailure> {
  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(code)) return onlineFailure('invalid-code');
  const authRes = await ensureOnlineUid();
  if (!authRes.ok) return authRes;
  const uid = authRes.uid;
  const guest: RoomPlayer = { uid, ...identity, lastSeenMs: Date.now() };
  try {
    const room = await runTransaction(db!, async (tx) => {
      const ref = doc(db!, 'onlineRooms', code);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw Object.assign(new Error('nf'), { kind: 'not-found' });
      const current = docToRoom(snap.data() as RoomDoc);
      const res = joinRoom(current, guest, Date.now());
      if (!res.ok) throw Object.assign(new Error(res.error), { kind: res.error });
      tx.set(ref, roomToDoc(res.room));
      return res.room;
    });
    return { ok: true, room, uid };
  } catch (error: any) {
    if (error?.kind) return onlineFailure(error.kind);
    return mapFirebaseError(error);
  }
}

export function subscribeOnlineRoom(
  code: string,
  onRoom: (room: OnlineRoom | null) => void,
  onError: (f: OnlineFailure) => void
): () => void {
  if (!db) {
    onError(onlineFailure('not-configured'));
    return () => {};
  }
  return onSnapshot(
    doc(db, 'onlineRooms', code),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      try {
        onRoom(docToRoom(snap.data() as RoomDoc));
      } catch {
        onError(onlineFailure('network'));
      }
    },
    (error) => onError(mapFirebaseError(error))
  );
}

type Transition = (room: OnlineRoom, uid: string, nowMs: number) =>
  | { ok: true; room: OnlineRoom }
  | { ok: false; error: RoomError };

async function transitionRoom(
  code: string,
  transition: Transition
): Promise<{ ok: true; room: OnlineRoom } | OnlineFailure> {
  const authRes = await ensureOnlineUid();
  if (!authRes.ok) return authRes;
  try {
    const room = await runTransaction(db!, async (tx) => {
      const ref = doc(db!, 'onlineRooms', code);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw Object.assign(new Error('nf'), { kind: 'not-found' });
      const current = docToRoom(snap.data() as RoomDoc);
      const res = transition(current, authRes.uid, Date.now());
      if (!res.ok) throw Object.assign(new Error(res.error), { kind: res.error });
      tx.set(ref, roomToDoc(res.room));
      return res.room;
    });
    return { ok: true, room };
  } catch (error: any) {
    if (error?.kind) return onlineFailure(error.kind);
    return mapFirebaseError(error);
  }
}

export function sendOnlineMove(code: string, move: RoomMove) {
  return transitionRoom(code, (room, uid, now) => applyRoomMove(room, uid, move, now));
}

export function forfeitOnlineRoom(code: string) {
  return transitionRoom(code, (room, uid, now) => forfeitRoom(room, uid, now));
}

export function claimOnlineDisconnectWin(code: string) {
  return transitionRoom(code, (room, uid, now) => claimDisconnectWin(room, uid, now));
}

export function requestOnlineRematch(code: string) {
  return transitionRoom(code, (room, uid, now) => requestRematch(room, uid, now));
}

/** Heartbeat so the opponent can see presence / claim a disconnect win. */
export async function heartbeatOnlineRoom(code: string): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db!, 'onlineRooms', code);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = docToRoom(snap.data() as RoomDoc);
      if (!room.players.some((p) => p.uid === uid)) return;
      room.players = room.players.map((p) =>
        p.uid === uid ? { ...p, lastSeenMs: Date.now() } : p
      );
      tx.set(ref, roomToDoc(room));
    });
  } catch {
    /* presence is best-effort */
  }
}

/** Host deletes a still-waiting room when leaving; finished rooms stay for
 *  the opponent to see the result, then either player may delete. */
export async function leaveOnlineRoom(room: OnlineRoom): Promise<void> {
  if (!db) return;
  if (room.status === 'playing') return; // forfeit first (UI handles)
  try {
    await deleteDoc(doc(db, 'onlineRooms', room.code));
  } catch {
    /* best-effort cleanup */
  }
}

/* ── Player codes & friends ──────────────────────────────────────────── */

export interface PlayerCodeRecord {
  code: string;
  profileId: string;
  displayName: string;
  gameId: string;
  avatarUrl?: string;
}

/** Register/refresh my player-code lookup doc (best-effort). */
export async function registerPlayerCode(identity: RoomIdentity & { gameId?: string }): Promise<string> {
  const code = playerCodeFor(identity.profileId);
  const authRes = await ensureOnlineUid();
  if (!authRes.ok || !db) return code;
  try {
    await setDoc(doc(db, 'playerCodes', code), {
      code,
      authUid: authRes.uid,
      profileId: identity.profileId,
      displayName: identity.name.slice(0, 32),
      gameId: (identity.gameId || '').slice(0, 20),
      ...(identity.avatarUrl && identity.avatarUrl.length <= 2048
        ? { avatarUrl: identity.avatarUrl }
        : {}),
      updatedAtMs: Date.now(),
    });
  } catch {
    /* lookup registration is best-effort; code still displays */
  }
  return code;
}

export async function lookupPlayerCode(
  raw: string
): Promise<{ ok: true; record: PlayerCodeRecord } | OnlineFailure> {
  const code = parsePlayerCode(raw);
  if (!isValidRoomCode(code)) return onlineFailure('invalid-code');
  const authRes = await ensureOnlineUid();
  if (!authRes.ok) return authRes;
  try {
    const snap = await getDoc(doc(db!, 'playerCodes', code));
    if (!snap.exists()) return onlineFailure('not-found');
    const d = snap.data() as any;
    return {
      ok: true,
      record: {
        code,
        profileId: String(d.profileId || ''),
        displayName: String(d.displayName || 'Player'),
        gameId: String(d.gameId || ''),
        avatarUrl: d.avatarUrl || undefined,
      },
    };
  } catch (error) {
    return mapFirebaseError(error);
  }
}

/* ── Weekly points ───────────────────────────────────────────────────── */

export interface WeeklyScoreEntry {
  id: string; // profileId
  displayName: string;
  gameId?: string;
  avatarUrl?: string;
  points: number;
  weekId: string;
}

export async function publishWeeklyScore(
  weekId: string,
  identity: RoomIdentity & { gameId?: string },
  points: number
): Promise<boolean> {
  const authRes = await ensureOnlineUid();
  if (!authRes.ok || !db) return false;
  try {
    await setDoc(doc(db, 'weeklyScores', `${weekId}_${authRes.uid}`), {
      weekId,
      authUid: authRes.uid,
      profileId: identity.profileId,
      displayName: identity.name.slice(0, 32),
      gameId: (identity.gameId || '').slice(0, 20),
      ...(identity.avatarUrl && identity.avatarUrl.length <= 2048
        ? { avatarUrl: identity.avatarUrl }
        : {}),
      points: Math.max(0, Math.min(10000, Math.floor(points))),
      updatedAtMs: Date.now(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function fetchWeeklyScores(
  weekId: string
): Promise<{ ok: true; entries: WeeklyScoreEntry[] } | OnlineFailure> {
  const authRes = await ensureOnlineUid();
  if (!authRes.ok) return authRes;
  try {
    const q = query(
      collection(db!, 'weeklyScores'),
      where('weekId', '==', weekId),
      orderBy('points', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    const entries: WeeklyScoreEntry[] = [];
    snap.forEach((d) => {
      const v = d.data() as any;
      entries.push({
        id: String(v.profileId || d.id),
        displayName: String(v.displayName || 'Player'),
        gameId: v.gameId || '',
        avatarUrl: v.avatarUrl || undefined,
        points: Number(v.points || 0),
        weekId,
      });
    });
    return { ok: true, entries };
  } catch (error) {
    return mapFirebaseError(error);
  }
}

/** Merge daily coins/XP into the signed-in account profile doc. Bounded by
 *  rules (owner may only increase xp by a capped delta, coins freely). */
export async function mergeDailyIntoCloudProfile(
  profileId: string,
  next: { coins: number; xp: number }
): Promise<boolean> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== profileId) return false;
  try {
    await updateDoc(doc(db, 'users', profileId), {
      coins: Math.max(0, Math.floor(next.coins)),
      xp: Math.max(0, Math.floor(next.xp)),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}
