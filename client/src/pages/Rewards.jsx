import { peek } from '../services/api';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTitle } from '../hooks/useTitle';
import { getRewardCenter, getRewardHistory, watchAdForReward, AdFlowError } from '../services/rewardService';
import { getWallet } from '../services/walletService';
import { PLACEMENT, PLACEMENT_INFO, STATE_LABEL } from '../economy/rewardTypes';
import { RewardButton, useCountdown, Spinner } from '../components/bits';
import { WormBar, Coin } from '../components/RewardArt';
import { RewardClaimed } from '../components/GameModals';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DailyRow, Missions, Spin } from '../components/RewardsExtras';
import * as audio from '../game/audio';

const PLACEMENT_EMOJI = { REVIVE: '💚', DOUBLE_SCORE: '🏆', DOUBLE_COINS: '🪙', EXTRA_MOVES: '👣', HINT: '💡', BOOSTER: '✨', DAILY_REWARD: '🎁', COSMETIC_UNLOCK: '👒' };

function PlacementCard({ p, onWatch, busy, i }) {
  const info = PLACEMENT_INFO[p.placement];
  const cd = useCountdown(p.state === 'COOLDOWN' ? p.availableAt : null);
  const isDaily = p.placement === PLACEMENT.DAILY_REWARD;
  return (
    <div className={`cp-note pl ${p.state.toLowerCase()}`} style={{ '--r': `${['-1.2', '1', '.8', '-.8'][i % 4]}deg` }}>
      <div className="nh"><span className="ic" aria-hidden="true">{PLACEMENT_EMOJI[p.placement] || '🎬'}</span><div><b>{info.title}</b><p className="pl-blurb">{info.blurb}</p></div></div>
      {isDaily ? (
        <RewardButton state={p.state} busy={busy} cooldown={cd} onClick={() => onWatch(p.placement)}>Watch ad</RewardButton>
      ) : (
        <span className={`nbtn st-${p.state.toLowerCase()}`}>{p.state === 'COOLDOWN' && cd ? `Try again in ${cd}` : p.state === 'AVAILABLE' ? 'Available in-game' : STATE_LABEL[p.state]}</span>
      )}
      {p.state === 'NOT_APPLICABLE' && p.placement !== PLACEMENT.COSMETIC_UNLOCK && <Link className="pl-link" to="/levels">Use it in a level →</Link>}
      {p.placement === PLACEMENT.COSMETIC_UNLOCK && <Link className="pl-link" to="/wardrobe">Open Wardrobe →</Link>}
      {p.reason && p.state !== 'AVAILABLE' && <p className="pl-reason">{p.reason}</p>}
    </div>
  );
}

export default function Rewards() {
  useTitle('Rewards');
  const { patchUser, refresh } = useAuth();
  const toast = useToast();
  const [center, setCenter] = useState(() => peek('/rewards/center') || null);
  const [history, setHistory] = useState(() => peek('/rewards/history')?.history || []);
  const [busy, setBusy] = useState(false);
  const [claimed, setClaimed] = useState(null);
  const [tab, setTab] = useState('camp');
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
      <div className="cp-top">
        <div className="rw-tabs" role="tablist">
          {[['camp', 'Rewards', '🏕️'], ['watch', 'Watch & Earn', '🎬']].map(([k, l, ic]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { audio.play('click'); setTab(k); }}><span aria-hidden="true">{ic}</span>{l}</button>)}
        </div>
        <Link to="/challenge" className="btn btn-yellow cp-chal">🍎 Daily Apple Challenge</Link>
      </div>
      {tab === 'camp' && <><DailyRow /><div className="cp-low"><Spin /><Missions /></div></>}
      {tab === 'watch' && (<>
        <p className="lead cp-lead">Rewarded ads are always optional. Every reward is verified and capped by the server.</p>
        <section className="cp-shelf wb-shelf" aria-label="Ads today">
          <h3 className="cp-tab">🎬 Ads today</h3>
          <div className="wb-usage">
            <div className="wb-count"><b>{u.today}</b><span>/ {u.dailyCap}</span><small>rewarded ads today</small></div>
            <div className="wb-bar"><WormBar pct={(u.today / u.dailyCap) * 100} /><small>This hour {u.thisHour}/{u.hourlyCap}{cd && ` · next ad available in ${cd}`}</small></div>
          </div>
        </section>
        <section className="cp-board" aria-label="Today's opportunities">
          <h3 className="cp-tab">🎁 Today's opportunities</h3>
          <div className="cp-notes wide">{center.placements.map((p, i) => <PlacementCard key={p.placement} p={p} i={i} onWatch={watch} busy={busy} />)}</div>
          <p className="wb-foot">Revive, double rewards, extra moves, hints and boosters appear on the game screen when you can actually use them. <Link to="/levels">Play a level</Link></p>
        </section>
        <section className="lb-list wb-history" aria-label="Reward history">
          <h3 className="cp-tab">📜 Reward history</h3>
          {history.length === 0 && <p className="lb-empty">No rewards yet. Your first ad reward will show up here.</p>}
          {history.map((h) => (
            <div key={h.id} className="lb-row">
              <span className="av"><span aria-hidden="true">{PLACEMENT_EMOJI[h.rewardType] || '🎬'}</span></span>
              <span className="nm">{PLACEMENT_INFO[h.rewardType]?.title || h.rewardType}<small className="hs">Rewarded ad {h.status === 'GRANTED' ? '✓' : h.status}{h.levelId ? ` · Level ${h.levelId}` : ''} · {new Date(h.createdAt).toLocaleString()}</small></span>
              <b className="sc2">{h.amount ? `+${h.amount}` : ''}{h.multiplier > 1 ? ` ×${h.multiplier}` : ''}</b>
            </div>
          ))}
        </section>
      </>)}
      {claimed && <RewardClaimed amount={claimed.amount} balance={claimed.balance} onClose={() => setClaimed(null)} />}
    </div>
  );
}

const txIcon = (t) => {
  const k = `${t.type} ${t.source || ''} ${t.description || ''}`;
  if (t.type === 'DEBIT' || t.type === 'BOOSTER_PURCHASE') return /hint/i.test(k) ? '💡' : /undo/i.test(k) ? '↩️' : /booster/i.test(k) ? '✨' : /skin|hat|cosmetic|background/i.test(k) ? '👒' : '🛍️';
  return /ad/i.test(t.source || '') ? '🎬' : /daily/i.test(k) ? '📅' : /spin/i.test(k) ? '🎡' : /mission/i.test(k) ? '🎯' : /level/i.test(k) ? '🗺️' : /welcome|bonus/i.test(k) ? '🎁' : '🪙';
};

export function Wallet() {
  useTitle('Wallet');
  const [w, setW] = useState(() => peek('/wallet') || null);
  const [all, setAll] = useState(false);
  useEffect(() => { getWallet().then(setW).catch(() => setW({ balance: 0, transactions: [] })); }, []);
  if (!w) return <Spinner />;
  const isOut = (t) => t.type === 'DEBIT' || t.type === 'BOOSTER_PURCHASE';
  const earned = w.transactions.filter((t) => !isOut(t)).reduce((n, t) => n + t.amount, 0);
  const spent = w.transactions.filter(isOut).reduce((n, t) => n + t.amount, 0);
  return (
    <div className="fill wal">
      <section className="wal-hero">
        <div className="wal-pouch" aria-hidden="true"><span>👛</span><Coin size={34} /></div>
        <div className="wal-bal"><span className="rw-eyebrow">My wallet</span><b>{w.balance.toLocaleString()}</b><small>coins in your pouch</small></div>
        <div className="wal-sum">
          <div className="in"><small>Earned</small><b>+{earned.toLocaleString()}</b></div>
          <div className="out"><small>Spent</small><b>{spent ? "-" : ""}{spent.toLocaleString()}</b></div>
        </div>
      </section>
      <section className="lb-list wal-ledger" aria-label="Transactions">
        <h3 className="cp-tab">📒 Coin ledger</h3>
        {w.transactions.length === 0 && <p className="lb-empty">No transactions yet. Play a level to earn your first coins!</p>}
        {(all ? w.transactions : w.transactions.slice(0, 5)).map((t) => {
          const out = isOut(t);
          return (
            <div key={t.id} className={`lb-row wal-row ${out ? 'out' : 'in'}`}>
              <span className="av"><span aria-hidden="true">{txIcon(t)}</span></span>
              <span className="nm">{t.description || t.source || t.type.replace('_', ' ')}<small className="hs">{t.type.replace('_', ' ').toLowerCase()}{t.createdAt ? ` · ${new Date(t.createdAt).toLocaleString()}` : ''}</small></span>
              <b className={`wal-amt ${out ? 'neg' : 'pos'}`}>{out ? '-' : '+'}{t.amount}</b>
              <span className="wal-after">{t.balanceAfter.toLocaleString()}<small>balance</small></span>
            </div>
          );
        })}
        {w.transactions.length > 5 && <button className="btn btn-yellow lb-cta" onClick={() => setAll((v) => !v)}>{all ? 'Show less' : `See older coins (${w.transactions.length - 5} more)`}</button>}
      </section>
      <p className="set-foot">Your balance is stored on the server. Every change is an immutable ledger entry.</p>
    </div>
  );
}
