import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Backpack, Check, Coins, Lock, PackageOpen, ShoppingBag, Sparkles, X } from 'lucide-react';
import type { Language, UserProfile } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import {
  BAG_EVENT, BAG_TOAST_EVENT, ITEM_CATALOG, PLAYER_CHARACTERS, SKIN_CATALOG, SLOT_NAMES,
  buySkin, equipCharacter, equipSkin, isSkinOwned, loadBag, markBagSeen, obtainText, useItem,
  type BagState,
} from '../utils/bag.ts';
import { loadProgress } from '../utils/playerProgress.ts';
import { PREMIUM_BANNER_TEMPLATES, SVG_FRAME_TEMPLATES } from '../utils/gameArtworks.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { PlayerCharacter, playerCharacterImage } from './CharacterSprites.tsx';
import { ShopView } from './ShopView.tsx';

type BagTab = 'characters' | 'skins' | 'items' | 'frames';

interface BagViewProps {
  lang: Language;
  user: UserProfile;
  frames: any[];
  onUserUpdated: (user: UserProfile) => void;
  /** coins/xp deltas from opening items or buying skins. */
  onWallet: (deltaCoins: number, deltaXp: number) => void;
  onNotify?: (level: 'success' | 'error' | 'info', message: string) => void;
}

function press() {
  soundEngine.playClick?.();
  soundEngine.vibrate(12);
}

export const BagView: React.FC<BagViewProps> = ({ lang, user, frames, onUserUpdated, onWallet, onNotify }) => {
  const isMy = lang === 'my';
  const [tab, setTab] = React.useState<BagTab>('characters');
  const [shopOpen, setShopOpen] = React.useState(false);
  const [bag, setBag] = React.useState<BagState>(() => loadBag());
  const [opening, setOpening] = React.useState<string | null>(null);
  const achievements = React.useMemo(() => loadProgress().achievements, [bag]);
  const unseenAtOpen = React.useRef<string[]>(bag.unseen);

  React.useEffect(() => {
    const onBag = (e: Event) => setBag((e as CustomEvent<BagState>).detail);
    window.addEventListener(BAG_EVENT, onBag);
    // Badge clears once the bag has been opened; unseen cards stay highlighted this visit.
    const t = window.setTimeout(() => markBagSeen(), 900);
    return () => { window.removeEventListener(BAG_EVENT, onBag); window.clearTimeout(t); };
  }, []);

  const isNew = (entry: string) => unseenAtOpen.current.includes(entry);

  const handleBuy = (skinId: string) => {
    press();
    const res = buySkin(skinId, user.coins || 0);
    if (!res) {
      onNotify?.('error', isMy ? 'ဒင်္ဂါး မလုံလောက်ပါ' : 'Not enough coins');
      return;
    }
    onWallet(-res.cost, 0);
    soundEngine.playCoin();
  };

  const handleEquip = (skinId: string) => {
    press();
    equipSkin(skinId);
    soundEngine.playNotify();
  };

  const handleOpenItem = (itemId: string, coins: number, xp: number) => {
    press();
    if (!useItem(itemId)) return;
    setOpening(itemId);
    soundEngine.playCoin();
    onWallet(coins, xp);
    window.setTimeout(() => setOpening(null), 1100);
  };

  const tabs: { id: BagTab; my: string; en: string }[] = [
    { id: 'characters', my: 'ဇာတ်ကောင်များ', en: 'Characters' },
    { id: 'skins', my: 'Skin များ', en: 'Skins' },
    { id: 'items', my: 'ပစ္စည်းများ', en: 'Items' },
    { id: 'frames', my: 'ဘောင် / တံခွန်', en: 'Frames & Banners' },
  ];

  const totalItems = Object.values(bag.items).reduce((n, c) => n + c, 0);

  return (
    <section className="aaa-screen bag-screen" aria-label={isMy ? 'အိတ်' : 'Bag'}>
      <header className="bag-head">
        <span className="bag-head-icon" aria-hidden="true"><Backpack className="h-6 w-6" /></span>
        <div className="min-w-0 flex-1">
          <h1 className="aaa-gold-text bag-title">{isMy ? 'ကျွန်ုပ်၏ အိတ်' : 'My Bag'}</h1>
          <p className="bag-sub">
            {isMy
              ? `ဇာတ်ကောင် ${bag.ownedCharacters.length} ဦး · Skin ${bag.ownedSkins.length} ခု · ပစ္စည်း ${totalItems} ခု`
              : `${bag.ownedCharacters.length} characters · ${bag.ownedSkins.length} skins · ${totalItems} items`}
          </p>
        </div>
        <button type="button" className="aaa-btn-gold bag-shop-btn" data-open-shop
          onClick={() => { press(); setShopOpen(true); }}>
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          {isMy ? 'ဆိုင်' : 'Shop'}
        </button>
        <span className="s3-hud-coins" aria-label={isMy ? `ဒင်္ဂါး ${user.coins || 0}` : `${user.coins || 0} coins`}>
          <Coins className="h-4 w-4 text-amber-300" aria-hidden="true" />
          <span className="tabular-nums">{user.coins || 0}</span>
        </span>
      </header>

      <div className="mr-tabbar bag-tabbar" role="tablist" aria-label={isMy ? 'အိတ် အမျိုးအစား' : 'Bag categories'}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={tab === t.id ? 'is-active' : ''}
            onClick={() => { press(); setTab(t.id); }}>
            {isMy ? t.my : t.en}
          </button>
        ))}
      </div>


      {tab === 'characters' && (
        <div className="mr-scroll-panel bag-panel" role="tabpanel">
          <div className="bag-grid shop-grid-chars">
            {PLAYER_CHARACTERS.map((c) => {
              const owned = bag.ownedCharacters.includes(c.id);
              const equipped = bag.equippedCharacter === c.id;
              return (
                <article key={c.id} data-bag-character={c.id}
                  className={`bag-card shop-char-card ${equipped ? 'is-equipped' : ''} ${owned ? '' : 'is-locked'} ${isNew(`character:${c.id}`) ? 'is-new' : ''}`}>
                  {isNew(`character:${c.id}`) && <span className="bag-new-badge">{isMy ? 'အသစ်' : 'NEW'}</span>}
                  <span className="shop-tier">{isMy ? c.tierMy : c.tierEn}</span>
                  <span className="shop-char-stage" aria-hidden="true">
                    {equipped
                      ? <PlayerCharacter characterId={c.id} reaction="win" className="shop-char-pose" />
                      : <img src={playerCharacterImage(c.id)} alt="" draggable={false} className="shop-char-img" />}
                  </span>
                  <strong className="bag-card-name">{isMy ? c.nameMy : c.nameEn}</strong>
                  <span className="bag-card-desc">{isMy ? c.descMy : c.descEn}</span>
                  {equipped ? (
                    <span className="bag-equipped-tag"><Check className="h-4 w-4" /> {isMy ? 'သုံးနေသည်' : 'Equipped'}</span>
                  ) : owned ? (
                    <button type="button" className="aaa-btn-gold bag-card-btn" data-bag-equip-character={c.id}
                      onClick={() => { press(); equipCharacter(c.id); soundEngine.playKidHappy(); }}>
                      {isMy ? 'ရွေးချယ်သုံးမည်' : 'Equip'}
                    </button>
                  ) : (
                    <button type="button" className="aaa-btn-navy bag-card-btn" data-bag-buy-character={c.id}
                      onClick={() => { press(); setShopOpen(true); }}>
                      <Coins className="h-4 w-4" /> {c.price} · {isMy ? 'ဆိုင်မှာ ဝယ်မည်' : 'Buy in Shop'}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          <p className="bag-note">
            {isMy
              ? '🧑 ရွေးချယ်ထားသော ဇာတ်ကောင်သည် ခန်းမ၊ VS မျက်နှာပြင်နှင့် ပွဲထဲတွင် သင့်ကိုယ်စား ပေါ်လာမည်'
              : '🧑 Your equipped character appears in the hall, VS screen and matches'}
          </p>
        </div>
      )}

      {tab === 'skins' && (
        <div className="mr-scroll-panel bag-panel" role="tabpanel">
          {(['disc', 'board', 'cardback', 'aura'] as const).map((slot) => (
            <div key={slot} className="bag-slot-group">
              <h2 className="bag-slot-title">{isMy ? SLOT_NAMES[slot].my : SLOT_NAMES[slot].en}</h2>
              <div className="bag-grid">
                {SKIN_CATALOG.filter((s) => s.slot === slot).map((skin) => {
                  const owned = isSkinOwned(bag, skin, user.xp || 0, achievements);
                  const equipped = bag.equipped[slot] === skin.id;
                  return (
                    <article key={skin.id}
                      className={`bag-card ${equipped ? 'is-equipped' : ''} ${owned ? '' : 'is-locked'} ${isNew(`skin:${skin.id}`) ? 'is-new' : ''}`}
                      data-bag-skin={skin.id}>
                      {isNew(`skin:${skin.id}`) && <span className="bag-new-badge">{isMy ? 'အသစ်' : 'NEW'}</span>}
                      <span className="bag-skin-preview" aria-hidden="true"
                        style={{ background: `radial-gradient(circle at 35% 30%, ${skin.colors[0]}, ${skin.colors[1]} 62%, ${skin.colors[2]})` }}>
                        <span className="bag-skin-icon">{skin.icon}</span>
                      </span>
                      <strong className="bag-card-name">{isMy ? skin.nameMy : skin.nameEn}</strong>
                      <span className="bag-card-desc">{isMy ? skin.descMy : skin.descEn}</span>
                      {equipped ? (
                        <span className="bag-equipped-tag"><Check className="h-4 w-4" /> {isMy ? 'တပ်ဆင်ပြီး' : 'Equipped'}</span>
                      ) : owned ? (
                        <button type="button" className="aaa-btn-gold bag-card-btn"
                          onClick={() => handleEquip(skin.id)}>
                          {isMy ? 'တပ်ဆင်မည်' : 'Equip'}
                        </button>
                      ) : skin.obtain === 'coins' ? (
                        <button type="button" className="aaa-btn-navy bag-card-btn"
                          disabled={(user.coins || 0) < (skin.price || 0)}
                          onClick={() => handleBuy(skin.id)}>
                          <Coins className="h-4 w-4" /> {skin.price}
                        </button>
                      ) : (
                        <span className="bag-locked-tag"><Lock className="h-3.5 w-3.5" /> {obtainText(skin, lang)}</span>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'items' && (
        <div className="mr-scroll-panel bag-panel" role="tabpanel">
          {totalItems === 0 ? (
            <div className="bag-empty">
              <PackageOpen className="h-12 w-12 text-amber-300/70" aria-hidden="true" />
              <strong>{isMy ? 'အိတ်ထဲမှာ ပစ္စည်း မရှိသေးပါ' : 'Your bag is empty'}</strong>
              <span>
                {isMy
                  ? 'နေ့စဉ်ဆု၊ မစ်ရှင်နှင့် အောင်မြင်မှုဆုများ ရလျှင် ပစ္စည်းများ ဒီမှာ ရောက်လာမည်'
                  : 'Items from daily rewards, missions and achievements will land here'}
              </span>
            </div>
          ) : (
            <div className="bag-grid bag-grid-items">
              {ITEM_CATALOG.filter((i) => (bag.items[i.id] || 0) > 0).map((item) => (
                <article key={item.id}
                  className={`bag-card ${isNew(`item:${item.id}`) ? 'is-new' : ''} ${opening === item.id ? 'is-opening' : ''}`}
                  data-bag-item={item.id}>
                  {isNew(`item:${item.id}`) && <span className="bag-new-badge">{isMy ? 'အသစ်' : 'NEW'}</span>}
                  <span className="bag-item-icon" aria-hidden="true">{item.icon}</span>
                  <strong className="bag-card-name">{isMy ? item.nameMy : item.nameEn}</strong>
                  <span className="bag-item-count">×{bag.items[item.id]}</span>
                  <span className="bag-card-desc">{isMy ? item.descMy : item.descEn}</span>
                  {item.use === 'open' ? (
                    <button type="button" className="aaa-btn-gold bag-card-btn"
                      onClick={() => handleOpenItem(item.id, item.coins || 0, item.xp || 0)}>
                      <Sparkles className="h-4 w-4" /> {isMy ? 'ဖွင့်မည်' : 'Open'}
                    </button>
                  ) : (
                    <span className="bag-locked-tag">{isMy ? 'ဂိမ်းထဲမှာ သုံးရန်' : 'Use in game'}</span>
                  )}
                </article>
              ))}
            </div>
          )}
          <p className="bag-note">
            {isMy
              ? '💡 အကြံပေး တိုကင်ကို ဉာဏ်စမ်း / မှတ်ဉာဏ် ဂိမ်းထဲမှာ သုံးနိုင်သည် · 🛡️ ဒိုင်းက အလိုအလျောက် ကာကွယ်ပေးသည်'
              : '💡 Hint Tokens work in Quiz / Memory · 🛡️ Shields protect automatically'}
          </p>
        </div>
      )}

      {tab === 'frames' && (
        <div className="mr-scroll-panel bag-panel" role="tabpanel">
          <h2 className="bag-slot-title">{isMy ? 'အဆင့်ဘောင်များ' : 'Avatar Frames'}</h2>
          <div className="bag-grid">
            {SVG_FRAME_TEMPLATES.map((tpl) => {
              const unlocked = (user.xp || 0) >= tpl.minXp;
              const equipped = user.frameId === tpl.id;
              return (
                <article key={tpl.id} className={`bag-card ${equipped ? 'is-equipped' : ''} ${unlocked ? '' : 'is-locked'}`}
                  data-bag-frame={tpl.id}>
                  <AvatarWithFrame avatarUrl={user.avatarUrl} frameId={tpl.id} frames={frames}
                    displayName={user.displayName} size="md" />
                  <strong className="bag-card-name">{isMy ? tpl.nameMy : tpl.name}</strong>
                  {equipped ? (
                    <span className="bag-equipped-tag"><Check className="h-4 w-4" /> {isMy ? 'တပ်ဆင်ပြီး' : 'Equipped'}</span>
                  ) : unlocked ? (
                    <button type="button" className="aaa-btn-gold bag-card-btn"
                      onClick={() => { press(); onUserUpdated({ ...user, frameId: tpl.id }); }}>
                      {isMy ? 'တပ်ဆင်မည်' : 'Equip'}
                    </button>
                  ) : (
                    <span className="bag-locked-tag"><Lock className="h-3.5 w-3.5" /> XP {tpl.minXp}</span>
                  )}
                </article>
              );
            })}
          </div>
          <h2 className="bag-slot-title">{isMy ? 'တံခွန်များ' : 'Banners'}</h2>
          <div className="bag-grid bag-grid-banners">
            {PREMIUM_BANNER_TEMPLATES.map((b) => {
              const unlocked = (user.xp || 0) >= b.minXp;
              const equipped = user.bannerId === b.id;
              return (
                <article key={b.id} className={`bag-card ${equipped ? 'is-equipped' : ''} ${unlocked ? '' : 'is-locked'}`}
                  data-bag-banner={b.id}>
                  <img src={b.imageUrl} alt="" className="bag-banner-img" />
                  <strong className="bag-card-name">{isMy ? b.nameMy : b.name}</strong>
                  {equipped ? (
                    <span className="bag-equipped-tag"><Check className="h-4 w-4" /> {isMy ? 'တပ်ဆင်ပြီး' : 'Equipped'}</span>
                  ) : unlocked ? (
                    <button type="button" className="aaa-btn-gold bag-card-btn"
                      onClick={() => { press(); onUserUpdated({ ...user, bannerId: b.id }); }}>
                      {isMy ? 'တပ်ဆင်မည်' : 'Equip'}
                    </button>
                  ) : (
                    <span className="bag-locked-tag"><Lock className="h-3.5 w-3.5" /> XP {b.minXp}</span>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
      {shopOpen && (
        <ShopView lang={lang} coins={user.coins || 0} onWallet={onWallet}
          onClose={() => setShopOpen(false)} onNotify={onNotify} />
      )}
    </section>
  );
};

/** "အိတ်ထဲ ထည့်ပြီး" toast when a reward lands in the bag. */
export const BagToasts: React.FC<{ lang: Language }> = ({ lang }) => {
  const [toasts, setToasts] = React.useState<{ id: number; nameMy: string; nameEn: string; icon: string }[]>([]);
  React.useEffect(() => {
    let seq = 0;
    const onToast = (e: Event) => {
      const d = (e as CustomEvent<{ nameMy: string; nameEn: string; icon: string }>).detail;
      if (!d) return;
      const id = ++seq;
      setToasts((prev) => [...prev.slice(-2), { id, ...d }]);
      window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3400);
    };
    window.addEventListener(BAG_TOAST_EVENT, onToast);
    return () => window.removeEventListener(BAG_TOAST_EVENT, onToast);
  }, []);
  return (
    <div className="bag-toast-stack" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} className="bag-toast" role="status"
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}>
            <span className="bag-toast-icon" aria-hidden="true">{t.icon}</span>
            <span className="min-w-0">
              <strong>{lang === 'my' ? t.nameMy : t.nameEn}</strong>
              <span>{lang === 'my' ? '🎒 အိတ်ထဲ ထည့်ပြီး' : '🎒 Added to your bag'}</span>
            </span>
            <button type="button" aria-label={lang === 'my' ? 'ပိတ်မည်' : 'Dismiss'}
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}>
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
