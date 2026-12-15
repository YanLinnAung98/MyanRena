/* Stage 3 — friends by player code: own MR-XXXXXX code with copy, add by
   code (Firestore playerCodes lookup with local fallback), list, remove,
   and challenge (creates an online room code to share). */
import React from 'react';
import { Check, Copy, Swords, Trash2, UserPlus } from 'lucide-react';
import type { Language, UserProfile } from '../types.ts';
import { formatPlayerCode, parsePlayerCode, playerCodeFor, type RoomGame } from '../games/roomLogic.ts';
import { failureText, lookupPlayerCode, registerPlayerCode } from '../lib/onlineRoom.ts';
import { soundEngine } from '../utils/sound.ts';

export interface CodeFriend {
  code: string;
  profileId: string;
  displayName: string;
  gameId?: string;
  avatarUrl?: string;
  addedAtMs: number;
}

const KEY = 'myanrena_code_friends_v1';

export function loadCodeFriends(): CodeFriend[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((f) => f && f.code) : [];
  } catch {
    return [];
  }
}

function saveCodeFriends(list: CodeFriend[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

export const FriendsByCode: React.FC<{
  lang: Language;
  currentUser: UserProfile;
  onChallenge: (friendName: string, game: RoomGame) => void;
  onNotify: (level: string, message: string) => void;
}> = ({ lang, currentUser, onChallenge, onNotify }) => {
  const isMy = lang === 'my';
  const myCode = playerCodeFor(currentUser.id);
  const [friends, setFriends] = React.useState<CodeFriend[]>(() => loadCodeFriends());
  const [input, setInput] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    void registerPlayerCode({
      profileId: currentUser.id,
      name: currentUser.displayName || 'Player',
      avatarUrl: currentUser.avatarUrl,
      gameId: currentUser.gameId,
    });
  }, [currentUser.id, currentUser.displayName, currentUser.avatarUrl, currentUser.gameId]);

  const copyMyCode = async () => {
    try {
      await navigator.clipboard.writeText(formatPlayerCode(myCode));
      setCopied(true);
      soundEngine.playClick?.();
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard unavailable */ }
  };

  const addFriend = async () => {
    const code = parsePlayerCode(input);
    if (code.length !== 6) {
      setError(isMy ? 'မိတ်ဆွေကုဒ် ၆ လုံး ထည့်ပါ။ (ဥပမာ MR-ABC123)' : 'Enter the 6-character friend code (e.g. MR-ABC123).');
      return;
    }
    if (code === myCode) {
      setError(isMy ? 'မိမိကုဒ်ကို ထည့်၍ မရပါ။' : 'That is your own code.');
      return;
    }
    if (friends.some((f) => f.code === code)) {
      setError(isMy ? 'ဤမိတ်ဆွေ ရှိနေပြီးသားပါ။' : 'Already in your friend list.');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await lookupPlayerCode(code);
    setBusy(false);
    if (!res.ok) {
      // Graceful local fallback: keep the code so the friend can still be
      // challenged by room code once rules/registration are available.
      if (res.kind !== 'invalid-code') {
        const local: CodeFriend = {
          code,
          profileId: '',
          displayName: isMy ? `မိတ်ဆွေ ${formatPlayerCode(code)}` : `Friend ${formatPlayerCode(code)}`,
          addedAtMs: Date.now(),
        };
        const next = [...friends, local];
        setFriends(next);
        saveCodeFriends(next);
        setInput('');
        onNotify('info', isMy
          ? 'ကုဒ်ကို သိမ်းထားပါပြီ။ မိတ်ဆွေက ဂိမ်းထဲ တစ်ကြိမ်ဝင်ပြီးမှ အမည်ပေါ်ပါမည်။'
          : 'Code saved. Their name will appear after they open the game once.');
        return;
      }
      setError(failureText(res, lang));
      return;
    }
    const friend: CodeFriend = {
      code,
      profileId: res.record.profileId,
      displayName: res.record.displayName,
      gameId: res.record.gameId,
      avatarUrl: res.record.avatarUrl,
      addedAtMs: Date.now(),
    };
    const next = [...friends, friend];
    setFriends(next);
    saveCodeFriends(next);
    setInput('');
    soundEngine.playClick?.();
    onNotify('success', isMy
      ? `${friend.displayName} ကို မိတ်ဆွေစာရင်းထဲ ထည့်ပြီးပါပြီ။`
      : `${friend.displayName} added to your friends.`);
  };

  const removeFriend = (code: string) => {
    const next = friends.filter((f) => f.code !== code);
    setFriends(next);
    saveCodeFriends(next);
  };

  return (
    <section className="s3-friends aaa-frame" aria-label={isMy ? 'ကုဒ်ဖြင့် မိတ်ဆွေများ' : 'Friends by code'}>
      <div className="s3-friends-head">
        <div className="min-w-0">
          <h2 className="s3-panel-title">{isMy ? 'ကျွန်ုပ်၏ မိတ်ဆွေကုဒ်' : 'My friend code'}</h2>
          <p className="s3-my-code">{formatPlayerCode(myCode)}</p>
          <p className="s3-sub">
            {isMy ? 'ဤကုဒ်ကို မိတ်ဆွေထံ ပေးပါ — သူတို့ ထည့်လိုက်လျှင် မိတ်ဆွေဖြစ်ပါမည်။'
              : 'Share this code — friends add it to find you.'}
          </p>
        </div>
        <button type="button" className="aaa-btn-gold s3-small-btn" onClick={() => void copyMyCode()}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? (isMy ? 'ကူးပြီး' : 'Copied') : isMy ? 'ကုဒ်ကူးမည်' : 'Copy'}
        </button>
      </div>

      <div className="s3-join-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase().slice(0, 9))}
          placeholder="MR-ABC123"
          aria-label={isMy ? 'မိတ်ဆွေကုဒ်' : 'Friend code'}
          className="s3-code-input"
          autoCapitalize="characters"
          autoComplete="off"
        />
        <button type="button" disabled={busy} onClick={() => void addFriend()}
          className="aaa-btn-gold s3-join-btn">
          <UserPlus className="h-4 w-4" /> {busy ? '…' : isMy ? 'ထည့်မည်' : 'Add'}
        </button>
      </div>
      {error && <p className="s3-inline-error" role="alert">{error}</p>}

      {friends.length === 0 ? (
        <p className="s3-sub">
          {isMy ? 'ကုဒ်ဖြင့် ထည့်ထားသော မိတ်ဆွေ မရှိသေးပါ။' : 'No code friends yet.'}
        </p>
      ) : (
        <ul className="s3-friend-list">
          {friends.map((f) => (
            <li key={f.code} className="s3-friend">
              {f.avatarUrl ? (
                <img src={f.avatarUrl} alt="" className="s3-friend-avatar" />
              ) : (
                <span className="s3-friend-avatar s3-friend-initial" aria-hidden="true">
                  {(f.displayName || '?').slice(0, 1)}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="s3-friend-name">{f.displayName}</span>
                <span className="s3-friend-code">{formatPlayerCode(f.code)}{f.gameId ? ` · ${f.gameId}` : ''}</span>
              </span>
              <button type="button" className="aaa-btn-gold s3-small-btn"
                onClick={() => onChallenge(f.displayName, 'tictactoe')}
                aria-label={isMy ? `${f.displayName} ကို စိန်ခေါ်မည်` : `Challenge ${f.displayName}`}>
                <Swords className="h-4 w-4" /> {isMy ? 'စိန်ခေါ်မည်' : 'Challenge'}
              </button>
              <button type="button" className="aaa-icon-btn"
                onClick={() => removeFriend(f.code)}
                aria-label={isMy ? `${f.displayName} ကို ဖယ်မည်` : `Remove ${f.displayName}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
