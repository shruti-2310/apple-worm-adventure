import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { get } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { GAME_NAME, API_URL } from '../config/gameConfig';
import { Spinner } from '../components/bits';
import WormMascot from '../components/WormMascot';
import { LEVELS } from '../game/core/levels';
import { WORLD_NAMES, worldOfLevel } from '../economy/cosmetics';
import { getLeaderboard } from '../services/gameService';
import LevelEditor from './LevelEditor';

const ago = (d) => {
  if (!d) return '';
  const s = Math.max(1, Math.round((Date.now() - new Date(d)) / 1000));
  if (s < 90) return `${s}s ago`;
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 129600) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
};
const fmt = (n) => Number(n || 0).toLocaleString();

export const PAGE_SIZE = 10;

/** Previous / numbered pages / next, with a "Showing 1-10 of N" note. */
export function Pager({ total, page, onPage, size = PAGE_SIZE }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= size) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  // 1 … 4 5 [6] 7 8 … 20
  const nums = [...new Set([1, 2, page - 1, page, page + 1, pages - 1, pages])].filter((n) => n >= 1 && n <= pages).sort((x, y) => x - y);
  return (
    <nav className="adm-pager" aria-label="Pages">
      <span className="adm-pinfo">Showing <b>{fmt(from)}-{fmt(to)}</b> of <b>{fmt(total)}</b></span>
      <div className="adm-pbtns">
        <button type="button" className="pg" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">‹ Prev</button>
        {nums.map((n, i) => (
          <span key={n} className="pg-wrap">
            {i > 0 && n - nums[i - 1] > 1 && <span className="pg-gap">…</span>}
            <button type="button" className={`pg num ${n === page ? 'on' : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
          </span>
        ))}
        <button type="button" className="pg" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">Next ›</button>
      </div>
    </nav>
  );
}

/** Avatar bubble + name (+ optional second line). */
export const Who = ({ name, sub }) => (
  <span className="adm-who"><i className="adm-av" aria-hidden="true">{String(name || '?').slice(0, 1).toUpperCase()}</i><span><b>{name || '-'}</b>{sub && <small className="adm-sub">{sub}</small>}</span></span>
);

/** Table that shows 10 rows per page. */
export function DataTable({ cols, rows, empty = 'Nothing here yet.' }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  useEffect(() => { setPage(1); }, [rows.length]);
  const at = Math.min(page, pages);
  const shown = rows.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE);
  return (
    <div className="adm-table">
      <div className="adm-scroll">
        <table>
          <thead><tr>{cols.map((c) => <th key={c.key || c.label}>{c.label}</th>)}</tr></thead>
          <tbody>
            {shown.map((r, i) => <tr key={r.id || i}>{cols.map((c) => <td key={c.key || c.label}>{c.render ? c.render(r) : r[c.key]}</td>)}</tr>)}
            {!rows.length && <tr className="adm-none"><td colSpan={cols.length} className="adm-empty">{empty}</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager total={rows.length} page={at} onPage={setPage} />
    </div>
  );
}

export const Badge = ({ v }) => <span className={`adm-badge b-${String(v).toLowerCase().replace(/[^a-z]/g, '')}`}>{v}</span>;

function useFetch(path, deps = []) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { setD(null); get(path).then(setD).catch((e) => setErr(e.message)); }, [path, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return [d, err];
}

/* ---------------- Dashboard ---------------- */
function GrowthChart({ points }) {
  const w = 640, h = 210, pad = 30;
  const max = Math.max(1, ...points.map((p) => p.players)), min = Math.min(...points.map((p) => p.players));
  const span = Math.max(1, max - min);
  const x = (i) => pad + (i / Math.max(1, points.length - 1)) * (w - pad * 2);
  const y = (v) => h - pad - ((v - min) / span) * (h - pad * 2);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.players).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  return (
    <svg className="adm-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Player growth, ${last.players} players`}>
      {[0, 1, 2, 3].map((i) => <line key={i} x1={pad} x2={w - pad} y1={pad + (i * (h - pad * 2)) / 3} y2={pad + (i * (h - pad * 2)) / 3} className="grid" />)}
      <path d={`${line} L${x(points.length - 1)} ${h - pad} L${x(0)} ${h - pad} Z`} className="area" />
      <path d={line} className="ln" />
      <circle cx={x(points.length - 1)} cy={y(last.players)} r="5" className="dot" />
      <text x={pad} y={h - 8}>{points[0].day.slice(5)}</text>
      <text x={w - pad} y={h - 8} textAnchor="end">{last.day.slice(5)}</text>
      <text x={pad - 6} y={pad + 4} textAnchor="end">{fmt(max)}</text>
      <text x={pad - 6} y={h - pad + 4} textAnchor="end">{fmt(min)}</text>
    </svg>
  );
}

function Donut({ parts }) {
  const total = parts.reduce((n, p) => n + p.v, 0);
  let acc = 0;
  const stops = total ? parts.map((p) => { const a = (acc / total) * 100; acc += p.v; return `${p.c} ${a}% ${(acc / total) * 100}%`; }).join(', ') : '#e3e8dd 0 100%';
  return (
    <div className="adm-donut-wrap">
      <div className="adm-donut" style={{ background: `conic-gradient(${stops})` }}><div><b>{fmt(total)}</b><small>coins</small></div></div>
      <ul>{parts.map((p) => <li key={p.l}><i style={{ background: p.c }} />{p.l}<b>{total ? Math.round((p.v / total) * 100) : 0}%</b></li>)}</ul>
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const [d, err] = useFetch(`/admin/dashboard?days=${days}`);
  if (err) return <p className="adm-error">{err}</p>;
  if (!d) return <Spinner />;
  const podium = [d.topPlayers[1], d.topPlayers[0], d.topPlayers[2]];
  const icons = { user: '👤', coin: '🪙', trophy: '🏆' };
  return (
    <div>
      <div className="adm-welcome">
        <div>
          <h2>Welcome back, {user.name}! 👋</h2>
          <p>Here's what's happening in {GAME_NAME} today.</p>
        </div>
        <label className="adm-range">Last
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Date range">{[7, 30, 90].map((n) => <option key={n} value={n}>{n} days</option>)}</select>
        </label>
        <div className="adm-worm" aria-hidden="true"><WormMascot skin={user.cosmetics?.skin} hat={user.cosmetics?.hat} accessory={user.cosmetics?.accessory} /></div>
      </div>
      <div className="adm-kpis">
        <div className="adm-kpi k1"><span className="ic">👥</span><div><small>Total players</small><b>{fmt(d.totalPlayers)}</b><em>+{fmt(d.newPlayers)} in {d.days} days</em></div></div>
        <div className="adm-kpi k2"><span className="ic">🪙</span><div><small>Estimated ad revenue</small><b>${d.estimatedAdRevenueUsd.toFixed(2)}</b><em>{fmt(d.grantedAds)} verified ads (mock)</em></div></div>
        <div className="adm-kpi k3"><span className="ic">⚡</span><div><small>Active players</small><b>{fmt(d.activePlayers)}</b><em>played in {d.days} days</em></div></div>
        <div className="adm-kpi k4"><span className="ic">⏱️</span><div><small>Avg session</small><b>{d.avgSessionMinutes} min</b><em>completed sessions</em></div></div>
      </div>
      <div className="adm-grid2">
        <section className="adm-card"><h3>📈 Player growth</h3><GrowthChart points={d.growth} /></section>
        <section className="adm-card"><h3>🏆 Top players</h3>
          {d.topPlayers.length < 3 ? <p className="adm-empty">Needs at least 3 players with scores.</p> : (
            <div className="adm-podium">
              {podium.map((p, i) => { const rank = [2, 1, 3][i]; return (
                <div key={rank} className={`step s${rank}`}><span className="who">{p.name}</span><span className="sc">★ {fmt(p.score)}</span><div className="blk">{rank}</div></div>
              ); })}
            </div>
          )}
        </section>
      </div>
      <div className="adm-grid3">
        <section className="adm-card"><h3>⚡ Recent activity</h3>
          <ul className="adm-activity">
            {d.activity.map((a, i) => <li key={i}><span className="ic">{icons[a.icon]}</span><div><b>{a.title}</b><small>{a.text}</small></div><time>{ago(a.at)}</time></li>)}
            {!d.activity.length && <li className="adm-empty">No activity yet.</li>}
          </ul>
        </section>
        <section className="adm-card"><h3>👛 Coin flow ({d.days} days)</h3>
          <Donut parts={[{ l: 'Level and bonus rewards', v: d.coinFlow.rewards, c: '#3fae4a' }, { l: 'Rewarded ads', v: d.coinFlow.ads, c: '#f2b01e' }, { l: 'Spent in game', v: d.coinFlow.spent, c: '#3b82f6' }]} />
        </section>
        <section className="adm-card"><h3>🚀 Quick actions</h3>
          <div className="adm-quick">
            {[['/admin/economy', '⚙️', 'Economy'], ['/admin/levels', '🗺️', 'Levels'], ['/admin/players', '👥', 'Players'], ['/admin/ads', '📺', 'Check ads'], ['/admin/wallet', '👛', 'Wallet log'], ['/admin/analytics', '📊', 'Reports']].map(([to, ic, l]) => <Link key={to} to={to}><span>{ic}</span>{l}</Link>)}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ---------------- Management lists ---------------- */
export function Players() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const [text, setText] = useState(q);
  const [d, err] = useFetch(`/admin/players?q=${encodeURIComponent(q)}`);
  useEffect(() => setText(q), [q]);
  return (
    <div>
      <form className="adm-bar" onSubmit={(e) => { e.preventDefault(); setSp(text ? { q: text } : {}); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name or email" aria-label="Search players" />
        <button className="adm-btn">Search</button>
        {d && <span className="adm-note">{fmt(d.players.length)} shown of {fmt(d.total)}</span>}
      </form>
      {err ? <p className="adm-error">{err}</p> : !d ? <Spinner /> : (
        <DataTable rows={d.players} cols={[
          { label: 'Player', render: (r) => <Who name={r.name} sub={r.email} /> },
          { label: 'Role', render: (r) => <Badge v={r.role} /> },
          { label: 'Level', key: 'level' }, { label: 'Completed', key: 'completed' },
          { label: 'Stars', key: 'stars' }, { label: 'Score', render: (r) => fmt(r.score) },
          { label: 'Coins', render: (r) => fmt(r.coins) }, { label: 'Joined', render: (r) => ago(r.joined) },
        ]} empty="No players match." />
      )}
    </div>
  );
}

export function Sessions() {
  const [d, err] = useFetch('/admin/sessions');
  if (err) return <p className="adm-error">{err}</p>;
  if (!d) return <Spinner />;
  return <DataTable rows={d.sessions} cols={[
    { label: 'Player', render: (r) => <Who name={r.player} /> }, { label: 'Level', key: 'levelId' }, { label: 'Status', render: (r) => <Badge v={r.status} /> },
    { label: 'Moves', key: 'moves' }, { label: 'Score', render: (r) => fmt(r.score) }, { label: 'Stars', key: 'stars' },
    { label: 'Coins', key: 'coins' }, { label: 'Time', render: (r) => (r.seconds == null ? '-' : `${r.seconds}s`) }, { label: 'Started', render: (r) => ago(r.started) },
  ]} empty="No game sessions yet." />;
}

export function Wallet() {
  const [d, err] = useFetch('/admin/wallet');
  if (err) return <p className="adm-error">{err}</p>;
  if (!d) return <Spinner />;
  return <DataTable rows={d.transactions} cols={[
    { label: 'Player', render: (r) => <Who name={r.player} /> }, { label: 'Type', render: (r) => <Badge v={r.type} /> },
    { label: 'Amount', render: (r) => <b className={r.amount < 0 ? 'neg' : 'pos'}>{r.amount > 0 ? '+' : ''}{r.amount}</b> },
    { label: 'Balance after', key: 'balanceAfter' }, { label: 'Source', key: 'source' }, { label: 'Description', key: 'description' }, { label: 'When', render: (r) => ago(r.at) },
  ]} empty="No wallet transactions yet." />;
}

export function Ads() {
  const [d, err] = useFetch('/admin/ads');
  if (err) return <p className="adm-error">{err}</p>;
  if (!d) return <Spinner />;
  return <DataTable rows={d.ads} cols={[
    { label: 'Player', render: (r) => <Who name={r.player} /> }, { label: 'Placement', key: 'placement' }, { label: 'Status', render: (r) => <Badge v={r.status} /> },
    { label: 'Provider', render: (r) => r.provider || '-' }, { label: 'Reject reason', render: (r) => r.rejectReason || '-' }, { label: 'When', render: (r) => ago(r.at) },
  ]} empty="No ad opportunities yet." />;
}

export function AdminLeaderboard() {
  const [d, setD] = useState(null);
  useEffect(() => { getLeaderboard('all').then(setD).catch(() => setD({ leaderboard: [] })); }, []);
  if (!d) return <Spinner />;
  return <DataTable rows={d.leaderboard} cols={[
    { label: 'Rank', render: (r) => <b>#{r.rank}</b> }, { label: 'Player', render: (r) => <Who name={r.player} /> }, { label: 'Score', render: (r) => fmt(r.score) }, { label: 'Stars', key: 'stars' }, { label: 'Levels', key: 'levels' },
  ]} empty="No scores yet." />;
}

const nice = (k) => k.toLowerCase().split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
export function AdminAchievements() {
  const [d, err] = useFetch('/admin/achievements');
  if (err) return <p className="adm-error">{err}</p>;
  if (!d) return <Spinner />;
  const rows = d.achievements.sort((a, b) => b.unlocked - a.unlocked).map((a) => ({ id: a.key, name: nice(a.key), unlocked: a.unlocked, pct: d.players ? Math.round((a.unlocked / d.players) * 100) : 0 }));
  return <DataTable rows={rows} cols={[
    { label: 'Achievement', key: 'name' }, { label: 'Players who unlocked it', key: 'unlocked' },
    { label: 'Share of players', render: (r) => <span className="adm-pct"><i><u style={{ width: `${r.pct}%` }} /></i>{r.pct}%</span> },
  ]} empty="Nobody has unlocked an achievement yet." />;
}

export function Levels() {
  const rows = useMemo(() => LEVELS.map((l) => ({ id: l.id, world: WORLD_NAMES[worldOfLevel(l.id)], difficulty: l.difficulty, objective: l.objective?.type, par: l.par, limit: l.moveLimit || '-' })), []);
  return (
    <div>
      <DataTable rows={rows} cols={[
        { label: 'Level', render: (r) => <b>{r.id}</b> }, { label: 'World', key: 'world' }, { label: 'Difficulty', render: (r) => <Badge v={r.difficulty} /> },
        { label: 'Objective', render: (r) => String(r.objective || '').replace(/_/g, ' ') }, { label: 'Par moves', key: 'par' }, { label: 'Move limit', key: 'limit' },
      ]} />
      <h3 className="adm-h">Community level editor</h3>
      <LevelEditor />
    </div>
  );
}

export function Settings() {
  const { user } = useAuth();
  const nav = useNavigate();
  const rows = [['Game name', GAME_NAME], ['API', API_URL], ['Signed in as', `${user.name} (${user.email || 'admin'})`], ['Role', user.role], ['Levels', `${LEVELS.length}`], ['Mode', import.meta.env.PROD ? 'Production build' : 'Development']];
  return (
    <div className="adm-card adm-settings">
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="adm-note">The game name comes from <code>GAME_NAME</code> on the server and <code>VITE_GAME_NAME</code> in the client. Economy values are edited on the Economy page.</p>
      <button className="adm-btn" onClick={() => nav('/admin/economy')}>Open economy settings</button>
    </div>
  );
}
