import { useCallback, useEffect, useRef, useState } from 'react';
import { getDaily, claimDaily } from '../services/rewardService';
import { getMissions, claimMission, getSpin, playSpin } from '../services/extrasService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Chest, Coin, Apples, WormBar, WheelArt } from './RewardArt';
import * as audio from '../game/audio';

/** The week as a shelf of treasure chests. Opened chests are claimed, the glowing one is today's. */
export function DailyRow() {
  const { refresh } = useAuth();
  const toast = useToast();
  const [d, setD] = useState(null);
  const load = useCallback(() => getDaily().then(setD).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  if (!d) return null;
  const claim = async () => {
    try {
      const r = await claimDaily();
      audio.play('coin');
      toast({ kind: 'success', title: `Daily reward: +${r.coins} coins`, text: `${r.streak}-day streak` });
      load(); refresh();
    } catch (e) { toast({ kind: 'error', title: e.message }); }
  };
  const cycle = d.table.length;
  const done = d.claimedToday ? ((d.streak - 1) % cycle) + 1 : d.streak % cycle;
  return (
    <section className="cp-shelf" aria-label="Daily login">
      <h3 className="cp-tab">📅 Daily Login · {d.streak}-day streak 🔥</h3>
      <div className="cp-plank" aria-hidden="true" />
      <div className="cp-days">
        {d.table.map((c, i) => {
          const isDone = i < done;
          const isNow = i === done && !d.claimedToday;
          const state = isDone ? 'done' : isNow ? 'now' : i === cycle - 1 ? 'gift' : 'next';
          return (
            <div key={i} className={`cp-slot ${isDone ? 'done' : ''} ${isNow ? 'now' : ''}`}>
              <span className="lbl">DAY {i + 1}</span>
              <Chest state={state} />
              {isNow
                ? <button className="btn btn-primary cp-claim" onClick={claim}>Claim {d.todayCoins}</button>
                : <div className="amt">{isDone ? 'Claimed' : <><Coin size={16} /> {c}</>}</div>}
            </div>
          );
        })}
      </div>
      {d.claimedToday && <p className="cp-note">Claimed today. Come back tomorrow for the next chest!</p>}
    </section>
  );
}

const missionIcon = (t = '') => (/apple/i.test(t) ? '🍎' : /star/i.test(t) ? '⭐' : /streak/i.test(t) ? '🔥' : /score/i.test(t) ? '🏆' : /level/i.test(t) ? '🗺️' : '🎯');
const TILT = ['-1.4', '1.2', '1', '-1'];

/** Missions pinned to a wooden notice board, each with a worm crawling along its progress bar. */
export function Missions() {
  const { refresh } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const load = useCallback(() => getMissions().then((d) => setList(d.missions)).catch(() => setList([])), []);
  useEffect(() => { load(); }, [load]);
  if (!list) return null;
  const claim = async (m) => {
    try {
      const r = await claimMission(m.id);
      audio.play('coin');
      toast({ kind: 'success', title: `Mission complete: +${r.coins ?? m.coins} coins` });
      load(); refresh();
    } catch (e) { toast({ kind: 'error', title: e.message }); }
  };
  return (
    <section className="cp-board" aria-label="Daily missions">
      <h3 className="cp-tab">🎯 Daily Missions</h3>
      <div className="cp-notes">
        {list.map((m, i) => {
          const title = m.title || m.name;
          const need = m.need ?? m.target ?? 1;
          const have = Math.min(m.have ?? m.progress ?? 0, need);
          return (
            <div key={m.id} className={`cp-note ${m.claimable ? 'ready' : ''} ${m.claimed ? 'claimed' : ''}`} style={{ '--r': `${TILT[i % 4]}deg` }}>
              <div className="nh"><span className="ic" aria-hidden="true">{m.claimed ? '✅' : missionIcon(title)}</span><b>{title}</b><span className="rw">+{m.coins} <Coin size={15} /></span></div>
              <div className="npr"><Apples filled={Math.round((have / need) * 5)} total={5} /><span>{have.toLocaleString()}/{need.toLocaleString()}</span></div>
              <WormBar pct={(have / need) * 100} />
              {m.claimed ? <span className="nbtn done">Done ✓</span>
                : m.claimable ? <button className="btn btn-primary nbtn" onClick={() => claim(m)}>Claim reward</button>
                  : <span className="nbtn wait">In progress</span>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Spin() {
  const { patchUser } = useAuth();
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [rot, setRot] = useState(0);
  const [busy, setBusy] = useState(false);
  const rotRef = useRef(0);
  useEffect(() => { getSpin().then(setInfo).catch(() => {}); }, []);
  if (!info) return null;
  const segs = info.segments;
  const a = 360 / segs.length;
  const play = async () => {
    setBusy(true);
    try {
      const r = await playSpin();
      const target = 360 - (r.index * a + a / 2);
      rotRef.current = rotRef.current + 360 * 5 + ((target - (rotRef.current % 360)) + 360) % 360;
      setRot(rotRef.current);
      setTimeout(() => {
        audio.play('coin');
        patchUser({ coins: r.balance });
        toast({ kind: 'success', title: `You won ${r.coins} coins!` });
        setInfo((x) => ({ ...x, canSpin: false }));
        setBusy(false);
      }, 4200);
    } catch (e) {
      toast({ kind: 'error', title: e.message });
      setBusy(false);
      getSpin().then(setInfo).catch(() => {});
    }
  };
  return (
    <section className="cp-spin" aria-label="Spin and win">
      <span className="spark s1" aria-hidden="true">✦</span><span className="spark s2" aria-hidden="true">✧</span><span className="spark s3" aria-hidden="true">✧</span><span className="spark s4" aria-hidden="true">✦</span>
      <h3 className="cp-flag">{info.canSpin ? 'FREE SPIN READY!' : 'SPIN & WIN'}</h3>
      <div className="wheel-wrap">
        <i className="wheel-pin" />
        <WheelArt segments={segs} rot={rot} />
      </div>
      <p className="cp-sub">The server picks the prize, so every spin is fair.</p>
      <button className="btn btn-yellow btn-lg" disabled={busy || !info.canSpin} onClick={play}>{busy ? 'Spinning…' : info.canSpin ? 'SPIN NOW' : 'Come back tomorrow'}</button>
    </section>
  );
}
