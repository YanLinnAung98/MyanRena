/* Stage 3 — room-code online multiplayer (TTT / Connect 4 / RPS) over
   Firestore realtime, with a clearly-labelled same-device practice room as
   the graceful fallback when Firebase rules / anonymous sign-in are not
   published yet. */
import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft, Check, Copy, Flag, LogOut, RefreshCw, Share2, Swords, Users, Wifi, WifiOff,
} from 'lucide-react';
import type { Connect4State, Language, RPSState, TTTState, UserProfile } from '../types.ts';
import {
  applyRoomMove, createRoom, forfeitRoom, isPresent, joinRoom, normalizeRoomCode,
  playerNumber, requestRematch, sanitizeRoomForViewer, turnUid,
  type OnlineRoom, type RoomGame, type RoomMove,
} from '../games/roomLogic.ts';
import {
  claimOnlineDisconnectWin, createOnlineRoom, failureText, forfeitOnlineRoom,
  heartbeatOnlineRoom, joinOnlineRoom, leaveOnlineRoom, requestOnlineRematch,
  sendOnlineMove, subscribeOnlineRoom, type OnlineFailure,
} from '../lib/onlineRoom.ts';
import { recordMission } from '../utils/daily.ts';
import { recordResult } from '../utils/playerProgress.ts';
import { soundEngine } from '../utils/sound.ts';
import { ConfirmDialog, HelpButton, HowToPlayOverlay, useHowTo } from './GameChrome.tsx';
import { C4BoardMini, RPSPickerMini, TTTBoardMini } from './MiniBoards.tsx';
import { GameBadgeIcon } from './PremiumIcons.tsx';

const GAMES: { id: RoomGame; my: string; en: string }[] = [
  { id: 'tictactoe', my: 'X/O အကွက်ချ', en: 'Tic-Tac-Toe' },
  { id: 'connect4', my: '၄ လုံးတန်း', en: '4 in a Row' },
  { id: 'rps', my: 'ကျောက် စက္ကူ ကတ်ကြေး', en: 'Rock Paper Scissors' },
];

export const OnlineRoomView: React.FC<{
  lang: Language;
  currentUser: UserProfile;
  presetGame?: RoomGame;
  /** Friend-challenge: create a room immediately and show the code to share. */
  autoCreate?: boolean;
  challengeName?: string;
  onClose: () => void;
  onAwardXp?: (xp: number, won: boolean) => void;
}> = ({ lang, currentUser, presetGame, autoCreate, challengeName, onClose, onAwardXp }) => {
  const isMy = lang === 'my';
  const [game, setGame] = React.useState<RoomGame>(presetGame || 'tictactoe');
  const [joinCode, setJoinCode] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [room, setRoom] = React.useState<OnlineRoom | null>(null);
  const [myUid, setMyUid] = React.useState<string>('');
  const [localMode, setLocalMode] = React.useState(false);
  const [now, setNow] = React.useState(Date.now());
  const [surrenderOpen, setSurrenderOpen] = React.useState(false);
  const { howToOpen, openHowTo, closeHowTo } = useHowTo(game, false);
  const awardedRef = React.useRef<Set<string>>(new Set());
  const autoCreatedRef = React.useRef(false);

  const identity = React.useMemo(
    () => ({
      profileId: currentUser.id,
      name: currentUser.displayName || (isMy ? 'ကစားသမား' : 'Player'),
      avatarUrl: currentUser.avatarUrl,
    }),
    [currentUser.id, currentUser.displayName, currentUser.avatarUrl, isMy]
  );

  const showFailure = (f: OnlineFailure) => setError(failureText(f, lang));

  const startLocalRoom = (g: RoomGame) => {
    const host = { uid: 'local_1', profileId: currentUser.id, name: identity.name, lastSeenMs: Date.now() };
    const guest = {
      uid: 'local_2', profileId: 'local_2',
      name: isMy ? 'ကစားသမား ၂ (ဤဖုန်း)' : 'Player 2 (this device)',
      lastSeenMs: Date.now(),
    };
    const created = createRoom('LOCAL1', g, host, Date.now());
    const joined = joinRoom(created, guest, Date.now());
    if (joined.ok) {
      setLocalMode(true);
      setMyUid('local_1');
      setRoom(joined.room);
      setError(null);
    }
  };

  const doCreate = React.useCallback(async (g: RoomGame) => {
    setBusy(true);
    setError(null);
    const res = await createOnlineRoom(g, identity);
    setBusy(false);
    if (!res.ok) {
      showFailure(res);
      return;
    }
    setLocalMode(false);
    setMyUid(res.uid);
    setRoom(res.room);
    soundEngine.playClick?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, lang]);

  React.useEffect(() => {
    if (autoCreate && !autoCreatedRef.current) {
      autoCreatedRef.current = true;
      void doCreate(presetGame || 'tictactoe');
    }
  }, [autoCreate, presetGame, doCreate]);

  const doJoin = async () => {
    const code = normalizeRoomCode(joinCode);
    if (code.length !== 6) {
      setError(isMy ? 'ကုဒ် ၆ လုံး အပြည့်ထည့်ပါ။' : 'Enter the full 6-character code.');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await joinOnlineRoom(code, identity);
    setBusy(false);
    if (!res.ok) {
      showFailure(res);
      return;
    }
    setLocalMode(false);
    setMyUid(res.uid);
    setRoom(res.room);
  };

  // Realtime subscription + heartbeat while in an online room.
  React.useEffect(() => {
    if (!room || localMode) return;
    const code = room.code;
    const unsub = subscribeOnlineRoom(
      code,
      (next) => {
        if (next === null) {
          setError(isMy ? 'အခန်း ပိတ်သွားပါပြီ။' : 'The room was closed.');
          setRoom(null);
        } else {
          setRoom(next);
        }
      },
      (f) => showFailure(f)
    );
    void heartbeatOnlineRoom(code);
    const hb = window.setInterval(() => void heartbeatOnlineRoom(code), 10_000);
    return () => {
      unsub();
      window.clearInterval(hb);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.code, localMode]);

  React.useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // XP + daily missions once per finished online round.
  React.useEffect(() => {
    if (!room || room.status !== 'finished' || localMode) return;
    const key = `${room.code}-${room.round}`;
    if (awardedRef.current.has(key)) return;
    awardedRef.current.add(key);
    recordMission('play');
    const won = room.winnerUid === myUid;
    recordResult(room.game, room.winnerUid === 'draw' ? 'draw' : won ? 'win' : 'loss',
      { key: `room:${key}` });
    if (won) recordMission('win');
    onAwardXp?.(won ? 60 : room.winnerUid === 'draw' ? 25 : 15, won);
    if (won) soundEngine.playWin();
  }, [room, myUid, localMode, onAwardXp]);

  const myNum = room ? playerNumber(room, myUid) : 0;
  // In local practice the "current" player is whoever must move next.
  const localTurnUid = room && localMode
    ? room.game === 'rps'
      ? ((room.state as RPSState).p1Submitted ? 'local_2' : 'local_1')
      : turnUid(room) || 'local_1'
    : myUid;
  const viewNum = room
    ? ((localMode ? playerNumber(room, localTurnUid) : myNum) || 1) as 1 | 2
    : 1;
  const viewRoom = room ? sanitizeRoomForViewer(room, localMode ? localTurnUid : myUid) : null;
  const opponent = room?.players.find((p) => p.uid !== myUid);
  const myTurn = room ? turnUid(room) === myUid : false;
  const opponentPresent = opponent ? isPresent(opponent, now) : false;

  const doMove = async (move: RoomMove) => {
    if (!room) return;
    soundEngine.playClick?.();
    if (localMode) {
      const res = applyRoomMove(room, localTurnUid, move, Date.now());
      if (res.ok) setRoom(res.room);
      return;
    }
    const res = await sendOnlineMove(room.code, move);
    if (!res.ok) showFailure(res);
    else setRoom(res.room);
  };

  const doForfeit = async () => {
    if (!room) return;
    if (localMode) {
      const res = forfeitRoom(room, localTurnUid, Date.now());
      if (res.ok) setRoom(res.room);
      return;
    }
    const res = await forfeitOnlineRoom(room.code);
    if (!res.ok) showFailure(res);
    else setRoom(res.room);
  };

  const doRematch = async () => {
    if (!room) return;
    if (localMode) {
      const a = requestRematch(room, 'local_1', Date.now());
      if (a.ok) {
        const b = requestRematch(a.room, 'local_2', Date.now());
        if (b.ok) setRoom(b.room);
      }
      return;
    }
    const res = await requestOnlineRematch(room.code);
    if (!res.ok) showFailure(res);
    else setRoom(res.room);
  };

  const doClaimDisconnect = async () => {
    if (!room) return;
    const res = await claimOnlineDisconnectWin(room.code);
    if (!res.ok) showFailure(res);
    else setRoom(res.room);
  };

  const doLeave = async () => {
    if (room && !localMode) {
      if (room.status === 'playing') await forfeitOnlineRoom(room.code).catch(() => null);
      else await leaveOnlineRoom(room);
    }
    setRoom(null);
    setLocalMode(false);
    setError(null);
  };

  const copyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard unavailable */ }
  };

  const shareCode = async () => {
    if (!room) return;
    const text = isMy
      ? `MyanRena အွန်လိုင်းအခန်း ကုဒ်: ${room.code} — ဂိမ်းထဲတွင် "အွန်လိုင်းအခန်း" မှ ဝင်ကစားပါ။ https://yanlinnaung98.github.io/MyanRena/`
      : `MyanRena online room code: ${room.code} — join via "Online Room" in the game. https://yanlinnaung98.github.io/MyanRena/`;
    try {
      if (navigator.share) await navigator.share({ title: 'MyanRena', text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch { /* user cancelled */ }
  };

  const statusText = (): string => {
    if (!room) return '';
    if (room.status === 'waiting') {
      return isMy ? 'မိတ်ဆွေ ဝင်လာရန် စောင့်နေသည်…' : 'Waiting for your friend to join…';
    }
    if (room.status === 'finished') {
      if (room.winnerUid === 'draw') return isMy ? 'သရေ ကျပါသည်။' : 'It is a draw.';
      const winner = room.players.find((p) => p.uid === room.winnerUid);
      const reason = room.finishReason === 'forfeit'
        ? isMy ? ' (တစ်ဖက်က အရှုံးပေးသည်)' : ' (by forfeit)'
        : room.finishReason === 'disconnect'
          ? isMy ? ' (တစ်ဖက် ချိတ်ဆက်မှု ပြတ်သည်)' : ' (opponent disconnected)'
          : '';
      if (localMode) return `${winner?.name || ''} ${isMy ? 'နိုင်ပါသည်' : 'wins'}${reason}`;
      return room.winnerUid === myUid
        ? `${isMy ? 'သင် နိုင်ပါပြီ!' : 'You win!'}${reason}`
        : `${isMy ? 'ပြိုင်ဘက် နိုင်သွားပါသည်။' : 'Your rival wins.'}${reason}`;
    }
    if (room.game === 'rps') return isMy ? 'ကျောက် စက္ကူ ကတ်ကြေး ရွေးပါ' : 'Make your pick';
    if (localMode) {
      const turnPlayer = room.players.find((p) => p.uid === localTurnUid);
      return isMy ? `${turnPlayer?.name || ''} အလှည့်` : `${turnPlayer?.name || ''} to move`;
    }
    return myTurn
      ? isMy ? 'သင့်အလှည့်ပါ — ရွေ့ပါ' : 'Your turn — make a move'
      : isMy ? 'ပြိုင်ဘက်အလှည့် — စောင့်ပါ…' : "Rival's turn — waiting…";
  };

  return (
    <section className="s3-screen" aria-label={isMy ? 'အွန်လိုင်းအခန်း' : 'Online room'}>
      <header className="s3-head">
        <button type="button" className="aaa-icon-btn" onClick={room ? doLeave : onClose}
          aria-label={isMy ? 'နောက်သို့' : 'Back'}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="aaa-gold-text s3-title">
            {isMy ? 'အွန်လိုင်းအခန်း' : 'Online Room'}
          </h1>
          <p className="s3-sub">
            {challengeName
              ? isMy ? `${challengeName} ကို စိန်ခေါ်ရန် ကုဒ်ကို မျှဝေပါ` : `Share the code to challenge ${challengeName}`
              : isMy ? 'ကုဒ် ၆ လုံးဖြင့် မိတ်ဆွေနှင့် တိုက်ရိုက်ကစားပါ' : 'Play a friend live with a 6-character code'}
          </p>
        </div>
        <span className="aaa-chip">
          {localMode ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4 text-emerald-300" />}
          {localMode ? (isMy ? 'ဤဖုန်း' : 'Local') : isMy ? 'အွန်လိုင်း' : 'Online'}
        </span>
        <HelpButton lang={lang} onClick={openHowTo} />
      </header>

      {error && (
        <div className="s3-error" role="alert">
          <p>{error}</p>
          {!room && (
            <button type="button" className="aaa-btn-navy s3-error-btn" onClick={() => startLocalRoom(game)}>
              {isMy ? 'တစ်ဖုန်းတည်း ၂ ဦး စမ်းကစားမည်' : 'Practice: 2 players on this device'}
            </button>
          )}
        </div>
      )}

      {!room ? (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="s3-panel aaa-frame">
          <h2 className="s3-panel-title"><Swords className="h-5 w-5 text-amber-300" />
            {isMy ? 'အခန်းအသစ် ဖွင့်မည်' : 'Create a room'}</h2>
          <div className="s3-game-row" role="radiogroup" aria-label={isMy ? 'ဂိမ်းရွေးပါ' : 'Choose game'}>
            {GAMES.map((g) => (
              <button key={g.id} type="button" role="radio" aria-checked={game === g.id}
                onClick={() => setGame(g.id)}
                className={`s3-game-btn ${game === g.id ? 'is-active' : ''}`}>
                <GameBadgeIcon gameType={g.id} className="h-8 w-8" />
                <span>{isMy ? g.my : g.en}</span>
              </button>
            ))}
          </div>
          <button type="button" disabled={busy} onClick={() => void doCreate(game)}
            className="aaa-btn-gold s3-big-btn">
            <Users className="h-5 w-5" />
            {busy ? (isMy ? 'ဖွင့်နေသည်…' : 'Creating…') : isMy ? 'အခန်းဖွင့်ပြီး ကုဒ်ရယူမည်' : 'Create room & get code'}
          </button>

          <div className="s3-divider"><span>{isMy ? 'သို့မဟုတ်' : 'OR'}</span></div>

          <h2 className="s3-panel-title">{isMy ? 'ကုဒ်ဖြင့် ဝင်မည်' : 'Join with a code'}</h2>
          <div className="s3-join-row">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
              placeholder="ABC123"
              aria-label={isMy ? 'အခန်းကုဒ်' : 'Room code'}
              className="s3-code-input"
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={6}
            />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => void doJoin()}
              className="aaa-btn-gold s3-join-btn">
              {isMy ? 'ဝင်မည်' : 'Join'}
            </button>
          </div>
          <button type="button" className="s3-local-link" onClick={() => startLocalRoom(game)}>
            {isMy
              ? 'အင်တာနက်မလိုဘဲ တစ်ဖုန်းတည်း ၂ ဦး စမ်းကစားမည်'
              : 'No internet? Practice with 2 players on this device'}
          </button>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="s3-panel aaa-frame">
          <div className="s3-room-top">
            <div>
              <p className="s3-room-game">
                {isMy ? GAMES.find((g) => g.id === room.game)?.my : GAMES.find((g) => g.id === room.game)?.en}
                {' · '}{isMy ? `ပွဲ ${room.round}` : `Match ${room.round}`}
              </p>
              {!localMode && (
                <p className="s3-room-code" aria-label={isMy ? `အခန်းကုဒ် ${room.code}` : `Room code ${room.code}`}>
                  {room.code}
                </p>
              )}
            </div>
            {!localMode && (
              <div className="s3-room-actions">
                <button type="button" className="aaa-btn-navy s3-small-btn" onClick={() => void copyCode()}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? (isMy ? 'ကူးပြီး' : 'Copied') : isMy ? 'ကုဒ်ကူးမည်' : 'Copy code'}
                </button>
                <button type="button" className="aaa-btn-gold s3-small-btn" onClick={() => void shareCode()}>
                  <Share2 className="h-4 w-4" /> {isMy ? 'မျှဝေမည်' : 'Share'}
                </button>
              </div>
            )}
          </div>

          <div className="s3-players">
            {room.players.map((p, i) => (
              <div key={p.uid} className={`s3-player ${turnUid(room) === p.uid && room.status === 'playing' ? 'is-turn' : ''}`}>
                <span className={`s3-presence ${localMode || isPresent(p, now) ? 'is-on' : 'is-off'}`} aria-hidden="true" />
                <span className="s3-player-name">
                  {p.name}
                  {!localMode && p.uid === myUid ? (isMy ? ' (သင်)' : ' (You)') : ''}
                </span>
                <span className="s3-player-mark">{room.game === 'rps' ? '' : i === 0 ? '✕' : '○'}</span>
              </div>
            ))}
            {room.players.length < 2 && (
              <div className="s3-player is-waiting">
                <span className="s3-presence" aria-hidden="true" />
                <span className="s3-player-name">{isMy ? 'မိတ်ဆွေ စောင့်နေသည်…' : 'Waiting for friend…'}</span>
              </div>
            )}
          </div>

          <p className="s3-status" aria-live="polite">{statusText()}</p>

          {room.status !== 'waiting' && viewRoom && (
            room.game === 'tictactoe' ? (
              <TTTBoardMini lang={lang} state={viewRoom.state as TTTState} myNum={viewNum}
                interactive={room.status === 'playing' && (localMode || myTurn)}
                onCell={(index) => void doMove({ kind: 'cell', index })} />
            ) : room.game === 'connect4' ? (
              <C4BoardMini lang={lang} state={viewRoom.state as Connect4State} myNum={viewNum}
                interactive={room.status === 'playing' && (localMode || myTurn)}
                onColumn={(col) => void doMove({ kind: 'column', col })} />
            ) : (
              <RPSPickerMini lang={lang} state={viewRoom.state as RPSState} myNum={viewNum}
                interactive={room.status === 'playing'}
                onChoice={(choice) => void doMove({ kind: 'choice', choice })} />
            )
          )}

          <div className="s3-room-btns">
            {room.status === 'finished' && (
              <button type="button" className="aaa-btn-gold s3-big-btn" onClick={() => void doRematch()}>
                <RefreshCw className="h-5 w-5" />
                {localMode
                  ? isMy ? 'နောက်တစ်ပွဲ ကစားမည်' : 'Play again'
                  : room.rematch[myUid]
                    ? isMy ? 'ပြိုင်ဘက် သဘောတူရန် စောင့်နေသည်…' : 'Waiting for rival to accept…'
                    : opponent && room.rematch[opponent.uid]
                      ? isMy ? 'ပြိုင်ဘက်က နောက်တစ်ပွဲ တောင်းသည် — လက်ခံမည်' : 'Rival wants a rematch — accept'
                      : isMy ? 'နောက်တစ်ပွဲ တောင်းမည်' : 'Request rematch'}
              </button>
            )}
            {room.status === 'playing' && !localMode && opponent && !opponentPresent && (
              <button type="button" className="aaa-btn-gold s3-big-btn" onClick={() => void doClaimDisconnect()}>
                {isMy ? 'ပြိုင်ဘက် ချိတ်ဆက်မှုပြတ် — အနိုင်ယူမည်' : 'Rival disconnected — claim win'}
              </button>
            )}
            {room.status === 'playing' && (
              <button type="button" className="aaa-btn-navy s3-big-btn" onClick={() => setSurrenderOpen(true)}>
                <Flag className="h-5 w-5" /> {isMy ? 'အရှုံးပေးမည်' : 'Forfeit'}
              </button>
            )}
            <button type="button" className="s3-local-link" onClick={() => void doLeave()}>
              <LogOut className="inline h-4 w-4" /> {isMy ? 'အခန်းမှ ထွက်မည်' : 'Leave room'}
            </button>
          </div>
        </motion.div>
      )}
      <ConfirmDialog lang={lang} open={surrenderOpen}
        titleMy="အရှုံးပေးထွက်မလား?" titleEn="Surrender this match?"
        bodyMy="ဒီပွဲကို အရှုံးအဖြစ် သတ်မှတ်ပါမည်။ သေချာပါသလား?"
        bodyEn="This match will be counted as a loss. Are you sure?"
        confirmMy="အရှုံးပေးမည်" confirmEn="Surrender"
        onConfirm={() => { setSurrenderOpen(false); void doForfeit(); }}
        onCancel={() => setSurrenderOpen(false)} />
      <HowToPlayOverlay lang={lang} game={game} open={howToOpen} onClose={closeHowTo} />
    </section>
  );
};
