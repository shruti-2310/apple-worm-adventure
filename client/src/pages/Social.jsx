import { peek } from '../services/api';
import { WormFace } from '../components/RewardArt';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import { getLeaderboard, getAchievements, getFriends, addFriend } from '../services/gameService';
import { useToast } from '../context/ToastContext';
import { Spinner } from '../components/bits';
import { GAME_NAME } from '../config/gameConfig';

function FriendCode({ onAdded }) {
  const toast = useToast();
  const [mine, setMine] = useState('…');
  const [code, setCode] = useState('');
  useEffect(() => { getFriends().then((d) => setMine(d.code)).catch(() => {}); }, []);
  const add = async (e) => {
    e.preventDefault();
    try {
      const r = await addFriend(code);
      toast({ kind: 'success', title: `${r.name} is now your friend` });
      setCode('');
      onAdded();
    } catch (ex) { toast({ kind: 'error', title: ex.message }); }
  };
  const copy = async (text, ok) => {
    try { await navigator.clipboard.writeText(text); toast({ kind: 'success', title: ok }); } catch { toast({ kind: 'error', title: 'Could not copy. Select the code and copy it by hand.' }); }
  };
  const share = async () => {
    const text = `Join me in ${GAME_NAME}! Open ${window.location.origin}, then Ranks > Friends and add my friend code: ${mine}`;
    if (navigator.share) { try { await navigator.share({ title: GAME_NAME, text }); return; } catch { /* cancelled */ } }
    copy(text, 'Invite message copied. Paste it to your friend!');
  };
  return (
    <section className="fr-card" aria-label="Friends">
      <div className="fr-mine">
        <span className="fr-lbl">Your friend code</span>
        <b className="fr-code" aria-live="polite">{mine}</b>
        <div className="fr-btns">
          <button type="button" className="btn btn-yellow" disabled={mine === '…'} onClick={() => copy(mine, 'Friend code copied')}>📋 Copy code</button>
          <button type="button" className="btn btn-primary" disabled={mine === '…'} onClick={share}>📨 Invite a friend</button>
        </div>
      </div>
      <form className="fr-add" onSubmit={add}>
        <span className="fr-lbl">Got a friend's code?</span>
        <div className="fr-row">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="8-letter code" maxLength={8} aria-label="Friend's code" autoComplete="off" />
          <button className="btn btn-primary" disabled={code.trim().length !== 8}>➕ Add friend</button>
        </div>
        <small>Adding a code makes you friends both ways.</small>
      </form>
    </section>
  );
}

export function Leaderboard() {
  useTitle('Leaderboard');
  const { user } = useAuth();
  const [period, setPeriod] = useState('all');
  const [data, setData] = useState(() => peek(`/leaderboard?period=${period}`) || null);
  const [added, setAdded] = useState(0);
  useEffect(() => {
    setData(peek(`/leaderboard?period=${period}`) || null);
    getLeaderboard(period).then(setData).catch(() => setData({ leaderboard: [], me: {} }));
  }, [period, added]);
  // Always ten places: real players first, the rest are honest "open spot" slots (nothing is made up).
  const real = data ? data.leaderboard.slice(0, 10) : [];
  const places = Array.from({ length: 10 }, (_, i) => real[i] || null);
  const HATS = ['crown', 'cap', 'top'];
  const step = (i) => {
    const r = places[i];
    const size = i === 0 ? 150 : 118;
    return (
      <div key={r ? r.userId : `open${i}`} className={`lb-step s${i + 1} ${r ? '' : 'open'}`}>
        <span className="lb-stars" aria-hidden="true">{'★'.repeat(3 - i)}</span>
        {r ? <WormFace name={r.player} hat={HATS[i]} size={size} /> : <WormFace name="?" colors={['#d5dccd', '#a3ad9a']} size={size} />}
        <div className="blk">
          <span className="medal" aria-label={`Place ${i + 1}`}>{i + 1}</span>
          <span className="nm">{r ? r.player : 'Open spot'}</span>
          <span className="pts">{r ? `${r.score.toLocaleString()} pts` : 'could be you'}</span>
        </div>
      </div>
    );
  };
  return (
    <div className="fill lb2">
      <div className="rw-tabs lb-tabs" role="tablist">
        {[['all', 'All time', '🌍'], ['weekly', 'Weekly', '📆'], ['monthly', 'Monthly', '🗓️'], ['friends', 'Friends', '🤝']].map(([k, l, ic]) => <button key={k} role="tab" aria-selected={period === k} className={period === k ? 'on' : ''} onClick={() => setPeriod(k)}><span aria-hidden="true">{ic}</span>{l}</button>)}
      </div>
      {period === 'friends' && <FriendCode onAdded={() => setAdded((n) => n + 1)} />}
      {!data ? <Spinner /> : period === 'friends' ? (
        <section className="lb-list fr-list" aria-label="Friends board">
          <h3 className="cp-tab">🤝 My friends</h3>
          {real.length <= 1 ? (
            <p className="lb-empty">No friends yet. Share your code above, or add a friend's code to see each other here.</p>
          ) : real.map((r) => (
            <div key={r.userId} className={`lb-row ${r.userId === user.id ? 'me' : ''}`}>
              <b className="n">#{r.rank}</b><span className="av"><WormFace name={r.player} size={40} clip /></span><span className="nm">{r.player}{r.userId === user.id ? ' (You)' : ''}</span><span className="stars">★ {r.stars}</span><b className="sc2">{r.score.toLocaleString()}</b>
            </div>
          ))}
        </section>
      ) : (
        <div className="lb-grid">
          <div className="lb-pod">
            <span className="lb-trophy" aria-hidden="true">🏆</span>
            {[1, 0, 2].map(step)}
            <span className="lb-confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 96 + 2}%`, top: `${(i * 23) % 70 + 2}%`, background: ['#ff6a5a', '#ffd23f', '#5ac8a8', '#6fa8ff', '#ff8fc1'][i % 5], transform: `rotate(${i * 37}deg)` }} />)}</span>
          </div>
          <div className="lb-side">
            <div className="lb-me"><span className="arrow">YOU ARE HERE</span><b className="rk">{data.me.rank ? `#${data.me.rank}` : '—'}</b><span className="av"><WormFace name={user.name} size={44} clip /></span><span className="who">{user.name} (You)</span><b className="pts">{(data.me.score || 0).toLocaleString()} pts</b></div>
            <section className="lb-list">
              <h3 className="cp-tab">🏅 Top Players</h3>
              {places.slice(3).map((r, k) => r ? (
                <div key={r.userId} className={`lb-row ${r.userId === user.id ? 'me' : ''}`}>
                  <b className="n">#{r.rank}</b><span className="av"><WormFace name={r.player} size={40} clip /></span><span className="nm">{r.player}{r.userId === user.id ? ' (You)' : ''}</span><span className="stars">★ {r.stars}</span><b className="sc2">{r.score.toLocaleString()}</b>
                </div>
              ) : (
                <div key={`open${k}`} className="lb-row open">
                  <b className="n">#{k + 4}</b><span className="av"><WormFace name="?" colors={['#d5dccd', '#a3ad9a']} size={40} clip /></span><span className="nm">Open spot<small className="hint"> · play levels to claim it</small></span>
                </div>
              ))}
              {real.length < 10 && <Link to="/levels" className="btn btn-primary lb-cta">Climb the board: play a level</Link>}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

const ICONS = { FIRST_APPLE: '🍎', APPLE_COLLECTOR: '🧺', WORM_BEGINNER: '🏅', PORTAL_FINDER: '🌀', MASTER_SOLVER: '🧠', WORM_LEGEND: '👑', STAR_COLLECTOR: '⭐', PERFECT_ROUTE: '⚡', GOLDEN_TOUCH: '✨', PERFECTIONIST: '💎', AD_SMART: '💡', ECONOMY_EXPLORER: '🧭' };

export function Achievements() {
  useTitle('Achievements');
  const [list, setList] = useState(() => peek('/achievements')?.achievements || null);
  const [filter, setFilter] = useState('all');
  useEffect(() => { getAchievements().then((d) => setList(d.achievements)).catch(() => setList([])); }, []);
  if (!list) return <Spinner />;
  const got = list.filter((a) => a.unlocked).length;
  const feat = list.filter((a) => a.unlocked).slice(-1)[0] || [...list].sort((a, b) => (b.progress?.have || 0) / (b.progress?.need || 1) - (a.progress?.have || 0) / (a.progress?.need || 1))[0];
  const shown = list.filter((a) => filter === 'all' || (filter === 'done') === !!a.unlocked);
  return (
    <div className="fill">
      <div className="seg-tabs" role="tablist" style={{ width: 'min(480px, 100%)' }}>
        {[['all', 'All'], ['done', 'Completed'], ['todo', 'In progress']].map(([k, l]) => <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
      </div>
      <div className="ach-head">
        <div className="card ach-feat panel">
          <div className="hex" aria-hidden="true">{ICONS[feat.key] || '🏆'}</div>
          <b>{feat.name}</b>
          <p>{feat.description}</p>
          {feat.unlocked ? <span className="ok">Unlocked ✓</span> : <span className="muted small">Next up · +{feat.coins} coins</span>}
        </div>
        <div className="card ach-prog panel">
          <b>{got} / {list.length} badges unlocked</b>
          <div className="bar" role="progressbar" aria-valuenow={got} aria-valuemax={list.length}><div style={{ width: `${(got / Math.max(1, list.length)) * 100}%` }} /></div>
          <span className="muted small">Each one pays a small coin bonus once.</span>
        </div>
      </div>
      {shown.length === 0 && <p className="lead">Nothing here yet.</p>}
      <div className="hexwall">
        {shown.map((a) => {
          const need = a.progress?.need || 1;
          const have = a.unlocked ? need : Math.min(a.progress?.have || 0, need);
          const pct = Math.round((have / need) * 100);
          return (
            <div key={a.key} className={`hx ${a.unlocked ? 'on' : ''}`} style={{ '--p': `${pct}%` }}>
              <div className="hx-gem" aria-hidden="true"><div className="hx-in"><span>{ICONS[a.key] || '🏆'}</span></div></div>
              <b>{a.name}</b>
              <p>{a.description}</p>
              {a.unlocked ? <span className="hx-tag ok">✓ Completed</span> : <span className="hx-tag">{have.toLocaleString()} / {need.toLocaleString()} · +{a.coins} 🪙</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
