import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { GAME_NAME } from '../config/gameConfig';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';
import Forest from './Forest';
import { AppleIcon } from './Art';
import { artOfLevel } from '../economy/cosmetics';
import * as audio from '../game/audio';

export function Logo({ small }) {
  return (
    <span className={`logo ${small ? 'small' : ''}`}>
      <span className="logo-mark" aria-hidden="true"><i /><i /><b /></span>
      <span className="logo-text">{GAME_NAME}</span>
    </span>
  );
}

const TABS = [
  ['/dashboard', 'Home', '🏠'],
  ['/levels', 'Levels', '🗺️'],
  ['/wardrobe', 'Wardrobe', '👒'],
  ['/rewards', 'Rewards', '🎁'],
  ['/leaderboard', 'Ranks', '🏆'],
  ['/achievements', 'Badges', '🎖️'],
];
const TITLES = { levels: 'Select Level', wardrobe: 'Wardrobe', rewards: 'Rewards', wallet: 'My Wallet', leaderboard: 'Leaderboard', achievements: 'Achievements', profile: 'Profile', settings: 'Settings', help: 'Help', admin: 'Admin Panel' };

function TopBar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const title = TITLES[useLocation().pathname.split('/')[1]];
  return (
    <header className="topbar">
      <Link to="/dashboard" className="brand" aria-label={`${GAME_NAME} home`}><AppleIcon size={30} /><span className="brand-name">{GAME_NAME.toLowerCase()}</span></Link>
      {title ? <h1 className="ribbon">{title}</h1> : <span />}
      <div className="pills">
        <Link to="/rewards" className="pill" aria-label="Wallet and rewards"><Icon name="coin" size={18} /> {user.coins.toLocaleString()}<span className="plus" aria-hidden="true">+</span></Link>
        <span className="pill hide-sm" aria-label="Total stars"><span className="gold">★</span> {user.totalStars}</span>
        <Link to="/profile" className="ava" aria-label="Profile">{(user.name || '?').slice(0, 1).toUpperCase()}</Link>
        <Link to="/settings" className="round-ic" aria-label="Settings"><Icon name="settings" size={18} /></Link>
        <button className="round-ic" aria-label="Log out" onClick={async () => { await logout(); nav('/'); }}><Icon name="logout" size={18} /></button>
      </div>
    </header>
  );
}

function TabBar() {
  const { user } = useAuth();
  const tabs = user?.role === 'admin' ? [...TABS, ['/admin', 'Admin', '🛡️']] : TABS;
  return (
    <nav className="tabbar" aria-label="Main">
      {tabs.map(([to, label, ic]) => (
        <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')} onClick={() => audio.play('click')}>
          <span aria-hidden="true">{ic}</span><span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const world = user ? artOfLevel(user.currentLevel || 1) : 0;
  const open = pathname === '/' || pathname === '/login' || pathname === '/register';
  return (
    <div className={`app ${user ? '' : 'guest'}`}>
      <Forest world={world} dim={pathname === '/' ? 0.04 : user ? 0.1 : 0.2} />
      {user && !open && <TopBar />}
      <main className="page"><div key={pathname} className="page-enter"><Outlet /></div></main>
      <footer className="site-foot">© {new Date().getFullYear()} {GAME_NAME} · <Link to="/help">Help</Link> · <Link to="/settings">Settings</Link></footer>
      {user && !open && <TabBar />}
    </div>
  );
}
