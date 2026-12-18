import { useCallback, useEffect, useRef, useState } from 'react';
import { getDaily, claimDaily } from '../services/rewardService';
import { getMissions, claimMission, getSpin, playSpin } from '../services/extrasService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Icon from './Icon';
import * as audio from '../game/audio';

const COLORS = ['#ff7a59', '#ffd23f', '#5ac8a8', '#6fa8ff', '#c78bff', '#ff8fc1', '#9bd34a', '#ffb347'];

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
    <div className="card daily-card">
      <div className="daily-head">
        <div><h3>Daily login · {d.streak}-day streak</h3><p className="muted small">{d.claimedToday ? 'Claimed today. Come back tomorrow!' : `Today: ${d.todayCoins} coins`}</p></div>
        <button className="btn btn-primary" disabled={d.claimedToday} onClick={claim}>{d.claimedToday ? 'Claimed' : 'Claim'}</button>
      </div>
      <div className="daily-row">
        {d.table.map((c, i) => (
          <div key={i} className={`day ${i < done ? 'done' : ''} ${i === done && !d.claimedToday ? 'today' : ''}`}><span>Day {i + 1}</span><span className="ic" aria-hidden="true">{i < done ? '✅' : i === d.table.length - 1 ? '🎁' : '🪙'}</span><b>{c}</b></div>
        ))}
      </div>
    </div>
  );
}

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
    <div>
      <div className="card mission-card">
        <h3 className="block-title">Missions</h3>
        {list.map((m) => {
          const need = m.need ?? m.target ?? 1;
          const have = Math.min(m.have ?? m.progress ?? 0, need);
          return (
            <div className="mission" key={m.id}>
              <div><b>{m.title || m.name}</b> <span className="muted small">+{m.coins} coins</span></div>
              {m.claimed ? <span className="ok"><Icon name="check" size={14} /> Done</span>
                : <button className="btn btn-primary btn-sm" disabled={!m.claimable} onClick={() => claim(m)}>Claim</button>}
              <div className="bar"><div style={{ width: `${(have / need) * 100}%` }} /></div>
              <span className="muted small">{have.toLocaleString()} / {need.toLocaleString()}</span>
            </div>
          );
        })}
      </div>
    </div>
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
  const n = segs.length;
  const a = 360 / n;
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
  const pt = (deg, r) => [100 + r * Math.sin((deg * Math.PI) / 180), 100 - r * Math.cos((deg * Math.PI) / 180)];
  return (
    <div>
      <div className="card spin-card">
        <h3>Spin &amp; Win</h3>
        <div className="wheel-wrap">
          <i className="wheel-pin" />
          <svg viewBox="0 0 200 200" className="wheel" style={{ transform: `rotate(${rot}deg)` }} aria-hidden="true">
            <circle cx="100" cy="100" r="98" fill="#2a3550" />
            {segs.map((s, i) => {
              const [x1, y1] = pt(i * a, 92); const [x2, y2] = pt((i + 1) * a, 92);
              const [tx, ty] = pt(i * a + a / 2, 66);
              return (
                <g key={i}>
                  <path d={`M100 100 L${x1} ${y1} A92 92 0 0 1 ${x2} ${y2}Z`} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth="1.5" />
                  <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight="700" fill="#2b1d0a" transform={`rotate(${i * a + a / 2} ${tx} ${ty})`}>{s.coins ?? s}</text>
                </g>
              );
            })}
            <circle cx="100" cy="100" r="13" fill="#ffd76a" stroke="#fff" strokeWidth="3" />
          </svg>
        </div>
        <div>
                    <p className="muted small">One free spin every day. The server picks the prize.</p>
          <button className="btn btn-yellow btn-lg" disabled={busy || !info.canSpin} onClick={play}>{busy ? 'Spinning…' : info.canSpin ? 'Spin now' : 'Come back tomorrow'}</button>
        </div>
      </div>
    </div>
  );
}
