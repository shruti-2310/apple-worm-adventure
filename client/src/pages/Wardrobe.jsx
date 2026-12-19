import { peek } from '../services/api';
import { useCallback, useEffect, useState } from 'react';
import WormMascot from '../components/WormMascot';
import { HatPreview } from '../components/Hats';
import { useTitle } from '../hooks/useTitle';
import { getCosmetics, equipCosmetic, buyCosmetic } from '../services/cosmeticsService';
import { watchAdForReward, AdFlowError } from '../services/rewardService';
import { PLACEMENT } from '../economy/rewardTypes';
import { BG_WORLD } from '../economy/cosmetics';
import { Spinner } from '../components/bits';
import Icon from '../components/Icon';
import { ForestArt } from '../components/Forest';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import * as audio from '../game/audio';

function unlockText(u) {
  if (u.type === 'level') return `Reach level ${u.value}`;
  if (u.type === 'stars') return `Collect ${u.value} stars`;
  if (u.type === 'ad') return 'Watch an ad';
  return 'Free';
}

function ItemCard({ kind, it, busy, onEquip, onAd, onBuy, price, coins, stars, skin }) {
  const locked = !it.owned;
  const world = kind === 'background' ? (it.world ?? 0) : 0;
  return (
    <div className={`card cos ${it.equipped ? 'equipped' : ''} ${locked ? 'locked' : ''}`}>
      {kind === 'skin' ? <WormMascot skin={it.id} /> : kind === 'accessory' ? <WormMascot skin={skin} accessory={it.id} /> : kind === 'hat' ? (it.id === 'none' ? <div className="hat-prev nohat">No hat</div> : <HatPreview id={it.id} skin={skin} />) : <div className="forest-mini" data-world={world}><ForestArt /></div>}
      <b>{it.name}</b>
      {it.equipped ? <span className="ok"><Icon name="check" size={14} /> Equipped</span>
        : it.owned ? <button className="btn btn-primary btn-sm" onClick={() => onEquip(kind, it.id)} disabled={busy}>Equip</button>
        : it.unlock.type === 'ad' ? (
          <span className="cos-buy">
            <button className="btn btn-secondary btn-sm" onClick={() => onAd(kind, it)} disabled={busy}><Icon name="tv" size={14} /> Watch ad</button>
            <button className="btn btn-yellow btn-sm" onClick={() => onBuy(kind, it)} disabled={busy || coins < price} title={coins < price ? 'Not enough coins' : undefined}><Icon name="coin" size={14} /> {price}</button>
          </span>
        )
        : <span className="lock-note"><Icon name="lock" size={14} /> {unlockText(it.unlock)}{it.unlock.type === 'stars' ? ` (${stars}/${it.unlock.value})` : ''}</span>}
    </div>
  );
}

export default function Wardrobe() {
  useTitle('Wardrobe');
  const { user, patchUser, refresh } = useAuth();
  const [tab, setTab] = useState('skin');
  const toast = useToast();
  const [data, setData] = useState(() => peek('/cosmetics') || null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { getCosmetics().then(setData).catch((e) => toast({ kind: 'error', title: e.message })); }, [toast]);
  useEffect(load, [load]);

  const equip = async (kind, itemId) => {
    setBusy(true);
    try {
      const r = await equipCosmetic(kind, itemId);
      patchUser({ cosmetics: r.user.cosmetics });
      audio.play('click');
      load();
    } catch (e) { toast({ kind: 'error', title: e.message }); } finally { setBusy(false); }
  };
  const unlockWithAd = async (kind, it) => {
    setBusy(true);
    try {
      await watchAdForReward({ placement: PLACEMENT.COSMETIC_UNLOCK, itemId: it.key });
      audio.play('double');
      toast({ kind: 'success', title: `${it.name} unlocked!` });
      refresh();
      await equipCosmetic(kind, it.id).then((r) => patchUser({ cosmetics: r.user.cosmetics }));
      load();
    } catch (e) {
      toast({ kind: 'error', title: e instanceof AdFlowError && e.code === 'AD_CLOSED' ? 'Reward not completed.' : e.message });
    } finally { setBusy(false); }
  };
  const buy = async (kind, it) => {
    setBusy(true);
    try {
      const r = await buyCosmetic(kind, it.id);
      audio.play('coin');
      patchUser({ coins: r.balance });
      toast({ kind: 'success', title: `${it.name} unlocked!` });
      await equipCosmetic(kind, it.id).then((x) => patchUser({ cosmetics: x.user.cosmetics }));
      load();
    } catch (e) { toast({ kind: 'error', title: e.message }); } finally { setBusy(false); }
  };
  if (!data) return <Spinner />;
  const cur = user?.cosmetics || {};
  const tabs = [['skin', 'Skins', '👕'], ['hat', 'Hats', '🎩'], ['accessory', 'Accessories', '🕶️'], ['background', 'Backgrounds', '🌄']];
  const items = tab === 'accessory' ? data.accessories || [] : tab === 'skin' ? data.skins : tab === 'hat' ? data.hats : data.backgrounds.map((it) => ({ ...it, world: BG_WORLD[it.id] ?? null }));
  return (
    <div className="ward ward2">
      <div className="ward-menu" role="tablist" aria-label="Wardrobe categories">
        {tabs.map(([k, l, ic]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { audio.play('click'); setTab(k); }}><span className="ic" aria-hidden="true">{ic}</span>{l}</button>)}
      </div>
      <div className="card ward-view">
        <WormMascot skin={cur.skin} hat={cur.hat} accessory={cur.accessory} />
        <h2>{data.skins.find((s) => s.equipped)?.name || 'Your worm'}</h2>
        <span className="ok">✓ Equipped</span>
        <p className="muted small center">{data.stars} stars collected. Unlock items by playing, with coins, or with an optional rewarded ad.</p>
      </div>
      <div className="ward-right">
        {tab === 'background' && <p className="lead">Backgrounds change the menu screens. Each level always shows its own world theme.</p>}
        <div className="cos-grid">
          {items.map((it) => <ItemCard key={it.id} kind={tab} it={it} busy={busy} onEquip={equip} onAd={unlockWithAd} onBuy={buy} price={data.price} coins={user.coins} stars={data.stars} skin={cur.skin} />)}
        </div>
      </div>
    </div>
  );
}
