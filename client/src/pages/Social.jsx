import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import { getLeaderboard, getAchievements, getFriends, addFriend } from '../services/gameService';
import { useToast } from '../context/ToastContext';
import { Spinner } from '../components/bits';

function FriendCode({ onAdded }) {
  const toast = useToast();
  const [mine, setMine] = useState('…');
  const [code, setCode] = useState('');
  useEffect(() => { getFriends().then((d) => setMine(d.code)).catch(() => {}); }, []);
  const add = async (e) => {
    e.preventDefault();
    try {
      const r = await addFriend(code);
      toast({ kind: 'success', title: `${r.name} added` });
      setCode('');
      onAdded();
    } catch (ex) { toast({ kind: 'error', title: ex.message }); }
  };
  return (
    <form className="card friend-code" onSubmit={add}>
      <span>Your friend code <b>{mine}</b></span>
      <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Friend's code" maxLength={8} aria-label="Friend's code" />
      <button className="btn btn-primary btn-sm" disabled={code.trim().length !== 8}>Add friend</button>
    </form>
  );
}

export function Leaderboard() {
  useTitle('Leaderboard');
  const { user } = useAuth();
  const [period, setPeriod] = useState('all');
  const [data, setData] = useState(null);
  const [added, setAdded] = useState(0);
  useEffect(() => {
    setData(null);
    getLeaderboard(period).then(setData).catch(() => setData({ leaderboard: [], me: {} }));
  }, [period, added]);
  const top = data && data.leaderboard.length >= 3;
  return (
    <div className="fill narrow">
      <div className="seg-tabs" role="tablist" style={{ width: 'min(480px, 100%)' }}>
        {[['all', 'All time'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['friends', 'Friends']].map(([k, l]) => <button key={k} role="tab" aria-selected={period === k} className={period === k ? 'on' : ''} onClick={() => setPeriod(k)}>{l}</button>)}
      </div>
      {period === 'friends' && <FriendCode onAdded={() => setAdded((n) => n + 1)} />}
      {!data ? <Spinner /> : (
        <>
          {top && (
            <div className="podium">
              {[1, 0, 2].map((i) => { const r = data.leaderboard[i]; return (
                <div key={r.userId} className={`card pod p${i + 1}`}>
                  <span className="medal">{i + 1}</span>
                  {i === 0 && <span className="crown" aria-hidden="true">👑</span>}
                  <span className="nm">{r.player}</span>
                  <b className="sc">{r.score.toLocaleString()}</b>
                  <span className="muted small">★ {r.stars}</span>
                </div>
              ); })}
            </div>
          )}
          <div className="card me-rank"><span className="muted">Your rank</span><b>{data.me.rank ? `#${data.me.rank}` : '—'}</b><span className="muted">Your score</span><b>{(data.me.score || 0).toLocaleString()}</b></div>
          <div className="card list table rank-list">
            <div className="list-row head"><span>Rank</span><span>Player</span><span>Score</span><span>Stars</span><span>Levels</span></div>
            {data.leaderboard.length === 0 && <p className="muted pad">No scores yet. Be the first!</p>}
            {data.leaderboard.slice(top ? 3 : 0).map((r) => (
              <div key={r.userId} className={`list-row ${r.userId === user.id ? 'me' : ''}`}>
                <b>#{r.rank}</b><span>{r.player}{r.userId === user.id ? ' (You)' : ''}</span><b>{r.score.toLocaleString()}</b><span>{r.stars}</span><span>{r.levels}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const ICONS = { FIRST_APPLE: '🍎', APPLE_COLLECTOR: '🧺', WORM_BEGINNER: '🏅', PORTAL_FINDER: '🌀', MASTER_SOLVER: '🧠', WORM_LEGEND: '👑', STAR_COLLECTOR: '⭐', PERFECT_ROUTE: '⚡', GOLDEN_TOUCH: '✨', PERFECTIONIST: '💎', AD_SMART: '💡', ECONOMY_EXPLORER: '🧭' };

export function Achievements() {
  useTitle('Achievements');
  const [list, setList] = useState(null);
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
      <div className="ach-grid">
        {shown.map((a) => {
          const have = a.unlocked ? 1 : Math.min(a.progress?.have || 0, a.progress?.need || 1);
          const need = a.unlocked ? 1 : a.progress?.need || 1;
          return (
            <div key={a.key} className={`card ach ${a.unlocked ? 'on' : ''}`}>
              <div className="hex" aria-hidden="true">{ICONS[a.key] || '🏆'}</div>
              <b>{a.name}</b>
              <p className="muted small">{a.description}</p>
              <div className="bar"><div style={{ width: `${(have / need) * 100}%` }} /></div>
              {a.unlocked ? <span className="ok">✓ Completed</span> : <span className="muted small">{have.toLocaleString()} / {need.toLocaleString()} · +{a.coins} coins</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
