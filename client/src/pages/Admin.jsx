import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Link, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import './admin.css';
import { GAME_NAME } from '../config/gameConfig';
import { useTitle } from '../hooks/useTitle';
import { get, put, post } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useEconomy } from '../context/EconomyContext';
import { Spinner } from '../components/bits';
import { useAuth } from '../context/AuthContext';
import { getMeta } from '../services/gameService';
import { Dashboard, Players, Sessions, Wallet, Ads, AdminLeaderboard, AdminAchievements, Levels, Settings } from './AdminPages';

const Tile = ({ l, v, sub }) => <div className="card stat"><span className="muted">{l}</span><b>{v}</b>{sub && <small className="muted">{sub}</small>}</div>;
const NAV = [
  ['/admin', 'Dashboard', '🏠'], ['/admin/players', 'Players', '👥'], ['/admin/levels', 'Levels', '🗺️'], ['/admin/sessions', 'Game sessions', '🎮'],
  ['/admin/wallet', 'Wallet & transactions', '👛'], ['/admin/rewards', 'Rewards', '🎁'], ['/admin/ads', 'Ads & verification', '📺'], ['/admin/leaderboard', 'Leaderboard', '🏆'],
  ['/admin/achievements', 'Achievements', '🎖️'], ['/admin/economy', 'Economy', '⚙️'], ['/admin/analytics', 'Reports & analytics', '📊'], ['/admin/settings', 'Settings', '🔧'],
];
const PL = ['REVIVE', 'DOUBLE_SCORE', 'DOUBLE_COINS', 'EXTRA_MOVES', 'HINT', 'BOOSTER', 'DAILY_REWARD', 'COSMETIC_UNLOCK'];

function Overview() {
  const [d, setD] = useState(null);
  useEffect(() => { get('/admin/analytics').then(setD); }, []);
  if (!d) return <Spinner />;
  const t = d.today;
  return (
    <div>
      <h3 className="section-title">Today</h3>
      <div className="stat-grid">
        <Tile l="Ad opportunities" v={t.adOpportunities} />
        <Tile l="Completed rewarded ads" v={t.completedRewardedAds} />
        <Tile l="Coins granted" v={t.coinsGranted} sub={`${t.coinsGrantedViaAds} via ads`} />
        <Tile l="Coins spent" v={t.coinsSpent} />
        <Tile l="Rewarded-ad completion rate" v={`${t.completionRatePct}%`} />
        <Tile l="Average ads / user" v={t.avgAdsPerUser} />
        <Tile l="Average reward / user" v={t.avgRewardPerUser} />
        <Tile l="Failed / rejected ads" v={t.failedOrRejectedAds} />
      </div>
      <h3 className="section-title">Reward budget model</h3>
      <div className="card pad">
        <p>Expected revenue/ad <b>${d.budget.revenuePerAdUsd.toFixed(4)}</b> → reward budget/ad <b>${d.budget.rewardBudgetPerAdUsd.toFixed(4)}</b> → max <b>{d.budget.maxCoinsPerAd} coins</b>/ad at ${d.budget.coinValueUsd}/coin.</p>
        <p>Coins granted via ads (all time): <b>{d.budget.adCoinsGranted}</b> / allowed <b>{d.budget.maxAllowedCoins}</b> {d.budget.withinBudget ? <span className="pos">· within budget</span> : <span className="neg">· OVER BUDGET: lower reward values</span>}</p>
      </div>
      <h3 className="section-title">Conversion by placement (all time)</h3>
      <div className="card list table">
        <div className="list-row head"><span>Placement</span><span>Offers</span><span>Completed</span><span>Granted</span><span>Conversion</span></div>
        {PL.map((p) => { const r = d.allTime.byPlacement[p] || { offers: 0, completed: 0, granted: 0, conversionPct: 0 }; return <div key={p} className="list-row"><b>{p}</b><span>{r.offers}</span><span>{r.completed}</span><span>{r.granted}</span><span className="adm-pct"><i><u style={{ width: `${Math.min(100, r.conversionPct)}%` }} /></i>{r.conversionPct}%</span></div>; })}
      </div>
    </div>
  );
}

const flatten = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? flatten(v, p + k + '.') : [[p + k, v]]));
const nest = (path, v) => path.split('.').reduceRight((acc, k) => ({ [k]: acc }), v);
const merge = (a, b) => { for (const k of Object.keys(b)) a[k] = typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] ? merge(a[k], b[k]) : b[k]; return a; };

function EconomyAdmin() {
  const toast = useToast();
  const { reload } = useEconomy();
  const [d, setD] = useState(null);
  const [edits, setEdits] = useState({});
  const load = () => get('/admin/economy').then((x) => { setD(x); setEdits({}); });
  useEffect(() => { load(); }, []);
  if (!d) return <Spinner />;
  const rows = flatten(d.config).filter(([k]) => !k.startsWith('budget'));
  const rowsBudget = flatten(d.config).filter(([k]) => k.startsWith('budget'));
  const save = async () => {
    let patch = {};
    for (const [k, v] of Object.entries(edits)) patch = merge(patch, nest(k, v));
    try { await put('/admin/economy', patch); toast({ kind: 'success', title: 'Economy updated (live for all players)' }); reload(); load(); } catch (e) { toast({ kind: 'error', title: e.message }); }
  };
  const reset = async () => { await post('/admin/economy/reset'); toast({ title: 'Reset to defaults' }); reload(); load(); };
  const field = ([k, v]) => {
    const cur = k in edits ? edits[k] : v;
    const onChange = (e) => {
      const raw = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      const val = typeof v === 'boolean' ? raw : Array.isArray(v) ? String(raw).split(',').map((n) => Number(n.trim())) : Number(raw);
      setEdits({ ...edits, [k]: val });
    };
    return (
      <label key={k} className={`econ-field ${k in edits ? 'dirty' : ''}`}>
        <span>{k}</span>
        {typeof v === 'boolean' ? <input type="checkbox" checked={cur} onChange={onChange} /> : <input value={Array.isArray(cur) ? cur.join(', ') : cur} onChange={onChange} inputMode="decimal" />}
      </label>
    );
  };
  return (
    <div>
      <p className="muted">Changes apply instantly to every player; no frontend rebuild. Values are bounds-checked on the server.</p>
      <div className="card pad econ-grid">{rows.map(field)}</div>
      <h3 className="section-title">Reward budget model</h3>
      <div className="card pad econ-grid">{rowsBudget.map(field)}</div>
      <p className="muted small">Derived: max {d.budget.maxCoinsPerAd} coins per ad.</p>
      <div className="row-buttons"><button className="btn btn-primary" disabled={!Object.keys(edits).length} onClick={save}>Save changes</button><button className="btn btn-secondary" onClick={reset}>Reset to defaults</button></div>
    </div>
  );
}

function RewardsAdmin() {
  const [rows, setRows] = useState(null);
  useEffect(() => { get('/admin/rewards').then((d) => setRows(d.rewards)); }, []);
  if (!rows) return <Spinner />;
  return (
    <div className="card list table">
      <div className="list-row head"><span>Player</span><span>Reward</span><span>Amount</span><span>Status</span><span>Event ID</span></div>
      {rows.map((r) => <div key={r.id} className="list-row"><span>{r.user}</span><b>{r.rewardType}</b><span>{r.amount}{r.multiplier > 1 ? ` ×${r.multiplier}` : ''}</span><span>{r.status}</span><span className="muted small trunc">{r.adEventId}</span></div>)}
      {!rows.length && <p className="muted pad">No reward transactions yet.</p>}
    </div>
  );
}

function AnalyticsAdmin() {
  const [d, setD] = useState(null);
  useEffect(() => { get('/admin/analytics').then(setD); }, []);
  if (!d) return <Spinner />;
  const max = Math.max(1, ...d.events.map((e) => e.count));
  return (
    <div>
      <div className="stat-grid"><Tile l="Players" v={d.users} /><Tile l="All-time ad opportunities" v={d.allTime.adOpportunities} /><Tile l="All-time granted rewards" v={d.allTime.grantedRewards} /><Tile l="Completion rate" v={`${d.allTime.completionRatePct}%`} /><Tile l="Game sessions" v={d.allTime.gameSessions} /><Tile l="Sessions / player" v={d.allTime.sessionsPerUser} /><Tile l="Average session" v={`${d.allTime.avgSessionSeconds}s`} /></div>
      <h3 className="section-title">A/B test on level reward</h3>
      <div className="card list table">
        <div className="list-row head"><span>Variant</span><span>Players</span><span>Sessions</span><span>Completed</span><span>Coins</span></div>
        {d.allTime.variants.map((v) => <div key={v.variant} className="list-row"><b>{v.variant}</b><span>{v.players}</span><span>{v.sessions}</span><span>{v.completed}</span><span>{v.coins}</span></div>)}
        {!d.allTime.variants.length && <p className="muted pad">Off. Turn on abTest.enabled in Economy.</p>}
      </div>
      <h3 className="section-title">Ad providers</h3>
      <div className="card list table">
        <div className="list-row head"><span>Provider</span><span>Ads requested</span><span>Rewards granted</span></div>
        {d.allTime.providers.map((p) => <div key={p.provider} className="list-row"><b>{p.provider}</b><span>{p.requested}</span><span>{p.granted}</span></div>)}
        {!d.allTime.providers.length && <p className="muted pad">No ads yet.</p>}
      </div>
      <h3 className="section-title">Tracked events</h3>
      <div className="card pad">{d.events.map((e) => <div key={e.name} className="bar-row"><span>{e.name}</span><div className="bar"><div style={{ width: `${(e.count / max) * 100}%` }} /></div><b>{e.count}</b></div>)}</div>
    </div>
  );
}

function Online() {
  const [ok, setOk] = useState(null);
  useEffect(() => { getMeta().then(() => setOk(true)).catch(() => setOk(false)); }, []);
  return <span className={`adm-online ${ok === false ? 'off' : ''}`}><i />{ok === null ? 'Checking' : ok ? 'Online' : 'Offline'}</span>;
}

export default function Admin() {
  useTitle('Admin');
  const { user } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const current = NAV.slice().reverse().find(([to]) => pathname === to || pathname.startsWith(to + '/')) || NAV[0];
  const [q, setQ] = useState('');
  return createPortal(
    <div className="adm">
      <aside className="adm-side">
        <div className="adm-brand"><span className="adm-logo">🐛</span><div><b>{GAME_NAME}</b><small>Admin panel</small></div></div>
        <nav>{NAV.map(([to, label, ic]) => <NavLink key={to} end={to === '/admin'} to={to}><span>{ic}</span>{label}</NavLink>)}</nav>
        <div className="adm-ver"><b>Game version</b><span>v1.0.0</span><Online /></div>
      </aside>
      <section className="adm-main">
        <header className="adm-top">
          <form onSubmit={(e) => { e.preventDefault(); nav(`/admin/players?q=${encodeURIComponent(q)}`); }} role="search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players by name or email" aria-label="Search players" />
          </form>
          <Link to="/dashboard" className="adm-back">← Back to game</Link>
          <div className="adm-me"><span className="adm-ava">{(user.name || '?').slice(0, 1).toUpperCase()}</span><div><b>{user.name}</b><small>Admin</small></div></div>
        </header>
        <div className="adm-body">
          {pathname !== '/admin' && <h1 className="adm-title">{current[2]} {current[1]}</h1>}
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="players" element={<Players />} />
            <Route path="levels" element={<Levels />} />
            <Route path="sessions" element={<Sessions />} />
            <Route path="wallet" element={<Wallet />} />
            <Route path="rewards" element={<RewardsAdmin />} />
            <Route path="ads" element={<Ads />} />
            <Route path="leaderboard" element={<AdminLeaderboard />} />
            <Route path="achievements" element={<AdminAchievements />} />
            <Route path="economy" element={<><Overview /><h3 className="section-title">Economy controls</h3><EconomyAdmin /></>} />
            <Route path="analytics" element={<AnalyticsAdmin />} />
            <Route path="settings" element={<Settings />} />
          </Routes>
        </div>
      </section>
    </div>,
    document.body,
  );
}
