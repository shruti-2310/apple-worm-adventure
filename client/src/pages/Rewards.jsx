import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTitle } from '../hooks/useTitle';
import { getRewardCenter, getRewardHistory, watchAdForReward, AdFlowError } from '../services/rewardService';
import { getWallet } from '../services/walletService';
import { PLACEMENT, PLACEMENT_INFO, STATE_LABEL } from '../economy/rewardTypes';
import { RewardButton, useCountdown, Spinner } from '../components/bits';
import { RewardClaimed } from '../components/GameModals';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DailyRow, Missions, Spin } from '../components/RewardsExtras';
import * as audio from '../game/audio';

function PlacementCard({ p, onWatch, busy }) {
  const info = PLACEMENT_INFO[p.placement];
  const cd = useCountdown(p.state === 'COOLDOWN' ? p.availableAt : null);
  const isDaily = p.placement === PLACEMENT.DAILY_REWARD;
  return (
    <div className={`card placement ${p.state.toLowerCase()}`}>
      <div className="placement-head"><div className="feature-icon"><Icon name={info.icon} size={24} /></div><div><b>{info.title}</b><p className="muted small">{info.blurb}</p></div></div>
      {isDaily ? (
        <RewardButton state={p.state} busy={busy} cooldown={cd} onClick={() => onWatch(p.placement)}>Watch ad</RewardButton>
      ) : (
        <div className={`status status-${p.state.toLowerCase()}`}>{p.state === 'COOLDOWN' && cd ? `Try again in ${cd}` : p.state === 'AVAILABLE' ? 'Available in-game' : STATE_LABEL[p.state]}</div>
      )}
      {p.state === 'NOT_APPLICABLE' && p.placement !== PLACEMENT.COSMETIC_UNLOCK && <Link className="btn btn-secondary btn-sm" to="/levels">Use it in a level</Link>}
      {p.placement === PLACEMENT.COSMETIC_UNLOCK && <Link className="btn btn-secondary btn-sm" to="/wardrobe">Open Wardrobe</Link>}
      {p.reason && p.state !== 'AVAILABLE' && <p className="muted small">{p.reason}</p>}
    </div>
  );
}

export default function Rewards() {
  useTitle('Rewards');
  const { patchUser, refresh } = useAuth();
  const toast = useToast();
  const [center, setCenter] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [claimed, setClaimed] = useState(null);
  const [tab, setTab] = useState('daily');
  const load = useCallback(() => {
    getRewardCenter().then(setCenter).catch(() => {});
    getRewardHistory().then((d) => setHistory(d.history)).catch(() => {});
  }, []);
  useEffect(load, [load]);
  const cd = useCountdown(center?.cooldownUntil);

  const watch = async (placement) => {
    setBusy(true);
    try {
      const r = await watchAdForReward({ placement });
      audio.play('double'); audio.play('coin');
      patchUser({ coins: r.balance });
      setClaimed({ amount: r.amount, balance: r.balance });
      refresh();
      load();
    } catch (e) {
      toast({ kind: 'error', title: e instanceof AdFlowError && e.code === 'AD_CLOSED' ? 'Reward not completed.' : e.message });
    } finally {
      setBusy(false);
    }
  };
  if (!center) return <Spinner />;
  const u = center.usage;
  return (
    <div className="fill">
      <div className="seg-tabs" role="tablist">
        {[['daily', 'Daily Rewards'], ['spin', 'Spin & Win'], ['missions', 'Missions'], ['watch', 'Watch & Earn']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { audio.play('click'); setTab(k); }}>{l}</button>)}
      </div>
      {tab === 'daily' && <><div className="card pad challenge-row"><div><b>Daily Apple Challenge</b><p className="muted small">A new puzzle every day. Win it for bonus coins.</p></div><Link className="btn btn-yellow" to="/challenge">Play</Link></div><DailyRow /><div className="reward-split"><Spin /><Missions /></div></>}
      {tab === 'spin' && <Spin />}
      {tab === 'missions' && <Missions />}
      {tab === 'watch' && (<>
        <p className="lead">Rewarded ads are always optional. Every reward is verified and capped by the server.</p>
      <div className="card usage">
        <div><b>{u.today}/{u.dailyCap}</b><span className="muted"> rewarded ads today</span></div>
        <div className="bar"><div style={{ width: `${Math.min(100, (u.today / u.dailyCap) * 100)}%` }} /></div>
        <div className="muted small">This hour {u.thisHour}/{u.hourlyCap}{cd && ` · next ad available in ${cd}`}</div>
      </div>
      <h3 className="section-title">Today's opportunities</h3>
      <div className="placement-grid">
        {center.placements.map((p) => <PlacementCard key={p.placement} p={p} onWatch={watch} busy={busy} />)}
      </div>
      <p className="muted small">Revive, double rewards, extra moves, hints and boosters appear on the game screen when you can actually use them. <Link to="/levels">Play a level</Link></p>
      <h3 className="section-title">Reward history</h3>
      <div className="card list">
        {history.length === 0 && <p className="muted pad">No rewards yet.</p>}
        {history.map((h) => (
          <div key={h.id} className="list-row">
            <b>{PLACEMENT_INFO[h.rewardType]?.title || h.rewardType}</b>
            <span className="muted">Rewarded ad {h.status === 'GRANTED' ? '✓' : h.status}{h.levelId ? ` · Level ${h.levelId}` : ''}</span>
            <span>{h.amount ? `+${h.amount}` : ''}{h.multiplier > 1 ? ` ×${h.multiplier}` : ''}</span>
            <span className="muted small">{new Date(h.createdAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
      </>)}
      {claimed && <RewardClaimed amount={claimed.amount} balance={claimed.balance} onClose={() => setClaimed(null)} />}
    </div>
  );
}

export function Wallet() {
  useTitle('Wallet');
  const [w, setW] = useState(null);
  useEffect(() => { getWallet().then(setW).catch(() => setW({ balance: 0, transactions: [] })); }, []);
  if (!w) return <Spinner />;
  return (
    <div className="fill narrow">
      <div className="card wallet-hero"><Icon name="coin" size={38} /><div><span className="muted">Balance</span><b>{w.balance.toLocaleString()}</b></div></div>
      <p className="muted small">Your balance is stored on the server. Every change below is an immutable ledger entry.</p>
      <div className="card list">
        <div className="list-row head"><span>Type</span><span>Source</span><span>Amount</span><span>Balance</span></div>
        {w.transactions.map((t) => {
          const out = t.type === 'DEBIT' || t.type === 'BOOSTER_PURCHASE';
          return <div key={t.id} className="list-row"><b>{t.type.replace('_', ' ')}</b><span className="muted">{t.description || t.source}</span><b className={out ? 'neg' : 'pos'}>{out ? '-' : '+'}{t.amount}</b><span>{t.balanceAfter}</span></div>;
        })}
      </div>
    </div>
  );
}
