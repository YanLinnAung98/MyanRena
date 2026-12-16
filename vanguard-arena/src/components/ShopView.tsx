/* Shop (ဆိုင်) layer: player characters, usable items, coin skins and a
   date-rotated daily deal. Opened from the hall and the bag; fits one
   screen (internal panel scroll only, like the bag). */
import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Coins, ShoppingBag, Sparkles, Tag, X } from 'lucide-react';
import type { Language } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import {
  BAG_EVENT, PLAYER_CHARACTERS, equipCharacter, equipSkin, loadBag, playerCharacter,
  type BagState,
} from '../utils/bag.ts';
import {
  EARN_HINTS, buyFromShop, dailyDeal, priceFor, shopCatalog,
  type ShopEntry, type ShopKind,
} from '../utils/shop.ts';
import { yangonDate } from '../utils/daily.ts';
import { PlayerCharacter, playerCharacterImage } from './CharacterSprites.tsx';

type ShopTab = 'characters' | 'items' | 'skins' | 'defense';

interface ShopViewProps {
  lang: Language;
  coins: number;
  onWallet: (deltaCoins: number, deltaXp: number) => void;
  onClose: () => void;
  onNotify?: (level: 'success' | 'error' | 'info', message: string) => void;
}

function press() {
  soundEngine.playClick?.();
  soundEngine.vibrate(12);
}

export const ShopView: React.FC<ShopViewProps> = ({ lang, coins, onWallet, onClose, onNotify }) => {
  const isMy = lang === 'my';
  const [tab, setTab] = React.useState<ShopTab>('characters');
  const [bag, setBag] = React.useState<BagState>(() => loadBag());
  const [confirm, setConfirm] = React.useState<ShopEntry | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<ShopEntry | null>(null);
  const today = yangonDate();
  const deal = dailyDeal(today);
  const catalog = shopCatalog();

  React.useEffect(() => {
    const onBag = (e: Event) => setBag((e as CustomEvent<BagState>).detail);
    window.addEventListener(BAG_EVENT, onBag);
    return () => window.removeEventListener(BAG_EVENT, onBag);
  }, []);

  const entryFor = (kind: ShopKind, id: string) => catalog.find((e) => e.kind === kind && e.id === id);
  const dealEntry = entryFor(deal.kind, deal.id);

  const openConfirm = (entry: ShopEntry) => {
    press();
    setError(null);
    setConfirm(entry);
  };

  const doBuy = () => {
    if (!confirm) return;
    const res = buyFromShop(confirm.kind, confirm.id, coins, today);
    if (!res.ok) {
      soundEngine.vibrate(30);
      setError(res.error === 'insufficient'
        ? (isMy
          ? `ဒင်္ဂါး မလုံလောက်ပါ — ${res.cost} လိုအပ်ပြီး ${coins} သာ ရှိပါသည်။ ${EARN_HINTS.my}`
          : `Not enough coins — need ${res.cost}, you have ${coins}. ${EARN_HINTS.en}`)
        : (isMy ? 'ဝယ်ယူ၍ မရပါ' : 'Cannot buy this'));
      return;
    }
    onWallet(-res.cost, 0);
    soundEngine.playCoin();
    soundEngine.vibrate(18);
    setConfirm(null);
    setSuccess(confirm);
    onNotify?.('success', isMy
      ? `${confirm.nameMy} ဝယ်ယူပြီးပါပြီ`
      : `${confirm.nameEn} purchased`);
    window.setTimeout(() => setSuccess(null), 2600);
  };

  const priceTag = (entry: ShopEntry) => {
    const price = priceFor(entry.kind, entry.id, today);
    const isDeal = deal.kind === entry.kind && deal.id === entry.id;
    return (
      <span className="shop-price">
        <Coins className="h-4 w-4" aria-hidden="true" />
        {isDeal && <s className="shop-price-was">{entry.basePrice}</s>}
        <b className="tabular-nums">{price}</b>
        {isDeal && <span className="shop-deal-badge">-{deal.discountPct}%</span>}
      </span>
    );
  };

  const buyButton = (entry: ShopEntry) => {
    const price = priceFor(entry.kind, entry.id, today);
    return (
      <button type="button" className={`aaa-btn-gold bag-card-btn ${coins < price ? 'shop-cant-afford' : ''}`}
        data-shop-buy={`${entry.kind}:${entry.id}`}
        onClick={() => openConfirm(entry)}>
        {priceTag(entry)}
      </button>
    );
  };

  const tabs: { id: ShopTab; my: string; en: string }[] = [
    { id: 'characters', my: 'ဇာတ်ကောင်များ', en: 'Characters' },
    { id: 'items', my: 'ပစ္စည်းများ', en: 'Items' },
    { id: 'skins', my: 'Skin များ', en: 'Skins' },
    { id: 'defense', my: 'ကာကွယ်ရေး', en: 'Defense' },
  ];

  return (
    <div className="shop-layer" role="dialog" aria-modal="true" aria-label={isMy ? 'ဆိုင်' : 'Shop'} data-shop-layer>
      <section className="aaa-screen shop-screen">
        <header className="bag-head">
          <span className="bag-head-icon" aria-hidden="true"><ShoppingBag className="h-6 w-6" /></span>
          <div className="min-w-0 flex-1">
            <h1 className="aaa-gold-text bag-title">{isMy ? 'ဆိုင်' : 'Shop'}</h1>
            <p className="bag-sub">
              {isMy ? 'ဇာတ်ကောင်၊ ပစ္စည်းနှင့် Skin များ ဒင်္ဂါးဖြင့် ဝယ်ပါ' : 'Buy characters, items & skins with coins'}
            </p>
          </div>
          <span className="s3-hud-coins" data-shop-coins aria-label={isMy ? `ဒင်္ဂါး ${coins}` : `${coins} coins`}>
            <Coins className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span className="tabular-nums">{coins}</span>
          </span>
          <button type="button" className="aaa-icon-btn shrink-0" onClick={() => { press(); onClose(); }}
            aria-label={isMy ? 'ဆိုင်ပိတ်မည်' : 'Close shop'}>
            <X className="h-5 w-5" />
          </button>
        </header>

        {dealEntry && (
          <button type="button" className="shop-deal" data-shop-deal={`${deal.kind}:${deal.id}`}
            onClick={() => openConfirm(dealEntry)}>
            <Tag className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-left">
              <strong>{isMy ? 'နေ့စဉ် အထူးလျှော့စျေး' : 'Daily Deal'} · -{deal.discountPct}%</strong>
              <span className="shop-deal-name">{isMy ? dealEntry.nameMy : dealEntry.nameEn}</span>
            </span>
            {priceTag(dealEntry)}
          </button>
        )}

        <div className="mr-tabbar bag-tabbar" role="tablist" aria-label={isMy ? 'ဆိုင် အမျိုးအစား' : 'Shop categories'}>
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
              className={tab === t.id ? 'is-active' : ''}
              onClick={() => { press(); setTab(t.id); }}>
              {isMy ? t.my : t.en}
            </button>
          ))}
        </div>

        <div className="mr-scroll-panel bag-panel" role="tabpanel">
          {tab === 'characters' && (
            <div className="bag-grid shop-grid-chars">
              {PLAYER_CHARACTERS.map((c) => {
                const entry = entryFor('character', c.id) as ShopEntry;
                const owned = bag.ownedCharacters.includes(c.id);
                const equipped = bag.equippedCharacter === c.id;
                return (
                  <article key={c.id} data-shop-character={c.id}
                    className={`bag-card shop-char-card ${equipped ? 'is-equipped' : ''} ${owned ? '' : 'is-locked'}`}>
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
                      <button type="button" className="aaa-btn-gold bag-card-btn" data-shop-equip={c.id}
                        onClick={() => { press(); equipCharacter(c.id); soundEngine.playKidHappy(); }}>
                        {isMy ? 'ရွေးချယ်သုံးမည်' : 'Equip'}
                      </button>
                    ) : c.price === 0 ? (
                      <button type="button" className="aaa-btn-gold bag-card-btn" onClick={() => openConfirm(entry)}>
                        {isMy ? 'အခမဲ့ ရယူမည်' : 'Get Free'}
                      </button>
                    ) : buyButton(entry)}
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'items' && (
            <div className="bag-grid bag-grid-items">
              {catalog.filter((e) => e.kind === 'item').map((entry) => (
                <article key={entry.id} className="bag-card" data-shop-item={entry.id}>
                  <span className="bag-item-icon" aria-hidden="true">{entry.icon}</span>
                  <strong className="bag-card-name">{isMy ? entry.nameMy : entry.nameEn}</strong>
                  <span className="bag-item-count">
                    {isMy ? `အိတ်ထဲ ${bag.items[entry.id] || 0} ခု` : `Owned ×${bag.items[entry.id] || 0}`}
                  </span>
                  <span className="bag-card-desc">{isMy ? entry.descMy : entry.descEn}</span>
                  {buyButton(entry)}
                </article>
              ))}
            </div>
          )}

          {tab === 'skins' && (
            <div className="bag-grid">
              {catalog.filter((e) => e.kind === 'skin').map((entry) => {
                const owned = bag.ownedSkins.includes(entry.id);
                return (
                  <article key={entry.id} className={`bag-card ${owned ? '' : 'is-locked'}`} data-shop-skin={entry.id}>
                    <span className="bag-item-icon" aria-hidden="true">{entry.icon}</span>
                    <strong className="bag-card-name">{isMy ? entry.nameMy : entry.nameEn}</strong>
                    <span className="bag-card-desc">{isMy ? entry.descMy : entry.descEn}</span>
                    {owned ? (
                      <button type="button" className="aaa-btn-gold bag-card-btn"
                        onClick={() => { press(); equipSkin(entry.id); soundEngine.playNotify(); }}>
                        {isMy ? 'တပ်ဆင်မည်' : 'Equip'}
                      </button>
                    ) : buyButton(entry)}
                  </article>
                );
              })}
            </div>
          )}


          {tab === 'defense' && (
            <div className="bag-grid">
              {catalog.filter((e) => e.kind === 'upgrade').map((entry) => {
                const m = /^upgrade-(lantern|fence|hut|shrine)-([23])$/.exec(entry.id);
                const type = m?.[1] || '';
                const level = Number(m?.[2] || 2);
                const current = bag.defenseUpgrades[type] || 1;
                const owned = current >= level;
                const locked = current < level - 1;
                return (
                  <article key={entry.id} className={`bag-card ${owned || locked ? 'is-locked' : ''}`} data-shop-upgrade={entry.id}>
                    <span className="bag-item-icon" aria-hidden="true">{entry.icon}</span>
                    <strong className="bag-card-name">{isMy ? entry.nameMy : entry.nameEn}</strong>
                    <span className="bag-item-count">
                      {isMy ? `လက်ရှိအဆင့် ${current}` : `Current Lv.${current}`}
                    </span>
                    <span className="bag-card-desc">{isMy ? entry.descMy : entry.descEn}</span>
                    {owned ? (
                      <span className="bag-equipped-tag"><Check className="h-4 w-4" /> {isMy ? 'ရရှိပြီး' : 'Owned'}</span>
                    ) : locked ? (
                      <span className="bag-locked-tag">{isMy ? `အဆင့် ${level - 1} အရင် ဝယ်ပါ` : `Buy Lv.${level - 1} first`}</span>
                    ) : buyButton(entry)}
                  </article>
                );
              })}
            </div>
          )}

          <p className="bag-note">🪙 {isMy ? EARN_HINTS.my : EARN_HINTS.en}</p>
        </div>
      </section>

      <AnimatePresence>
        {confirm && (
          <motion.div className="shop-confirm-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="shop-confirm aaa-frame" role="alertdialog" aria-modal="true"
              aria-label={isMy ? 'ဝယ်ယူမှု အတည်ပြုရန်' : 'Confirm purchase'}
              initial={{ scale: 0.9, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}>
              {confirm.kind === 'character' ? (
                <span className="shop-confirm-char" aria-hidden="true">
                  <PlayerCharacter characterId={confirm.id} reaction="idle" className="shop-char-pose" />
                </span>
              ) : (
                <span className="shop-confirm-icon" aria-hidden="true">{confirm.icon}</span>
              )}
              <h2 className="aaa-gold-text shop-confirm-title">{isMy ? confirm.nameMy : confirm.nameEn}</h2>
              <p className="shop-confirm-desc">{isMy ? confirm.descMy : confirm.descEn}</p>
              <p className="shop-confirm-math">
                {isMy ? 'စျေးနှုန်း' : 'Price'} {priceTag(confirm)}
                <span aria-hidden="true"> · </span>
                {isMy ? 'ဝယ်ပြီးလျှင် ကျန်မည်' : 'Balance after'}{' '}
                <b className="tabular-nums">{coins - priceFor(confirm.kind, confirm.id, today)}</b>
              </p>
              {error && <p className="shop-error" role="alert">{error}</p>}
              <div className="shop-confirm-btns">
                <button type="button" className="aaa-btn-navy shop-confirm-btn"
                  onClick={() => { press(); setConfirm(null); setError(null); }}>
                  {isMy ? 'မဝယ်တော့ပါ' : 'Cancel'}
                </button>
                <button type="button" className="aaa-btn-gold shop-confirm-btn" data-shop-confirm
                  onClick={doBuy}>
                  <Coins className="h-5 w-5" aria-hidden="true" />
                  {isMy ? 'ဝယ်မည်' : 'Buy'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {success && (
          <motion.div className="shop-success" role="status" data-shop-success={success.id}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="shop-success-card"
              initial={{ scale: 0.7, y: 30 }} animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
              <span className="s2-sparkles" aria-hidden="true">✦ ✧ ✦ ✧ ✦</span>
              {success.kind === 'character' ? (
                <span className="shop-confirm-char" aria-hidden="true">
                  <PlayerCharacter characterId={success.id} reaction="win" className="shop-char-pose" />
                </span>
              ) : (
                <span className="shop-confirm-icon" aria-hidden="true">{success.icon}</span>
              )}
              <strong className="aaa-gold-text shop-confirm-title">
                {isMy ? 'ဝယ်ယူပြီးပါပြီ!' : 'Purchased!'}
              </strong>
              <span className="shop-confirm-desc">
                {success.kind === 'character'
                  ? (isMy
                    ? `${playerCharacter(success.id).nameMy} ကို သင့်ဇာတ်ကောင်အဖြစ် ရွေးချယ်ထားပါသည်`
                    : `${playerCharacter(success.id).nameEn} is now your character`)
                  : (isMy ? '🎒 အိတ်ထဲ ထည့်ပြီး' : '🎒 Added to your bag')}
              </span>
              <button type="button" className="aaa-btn-gold shop-confirm-btn"
                onClick={() => setSuccess(null)}>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ကောင်းပါပြီ' : 'Great'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
