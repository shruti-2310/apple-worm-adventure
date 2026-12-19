import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import * as audio from '../game/audio';
import { TOTAL_LEVELS } from '../game/core/levels';
import WormMascot from '../components/WormMascot';
import { AppleIcon, GameLogo, Portal } from '../components/Art';

export default function Landing() {
  const { user } = useAuth();
  useTitle('');
  return (
    <div className="fill">
      <nav className="landing-nav" aria-label="Main">
        <Link to="/levels">Levels</Link><Link to="/rewards">Rewards</Link><Link to="/leaderboard">Leaderboard</Link><Link to="/help">Help</Link>
      </nav>
      <div className="landing-full">
        <div className="landing-copy">
          <GameLogo />
          <h2>EAT. GROW. SOLVE.</h2>
          <p>Guide your worm. Collect every apple. Find the perfect path.</p>
          <Link className="btn btn-yellow btn-xl" to={user ? '/dashboard' : '/register'} onClick={() => audio.unlockAudio()}>Play Now ▶</Link>
          {!user && <div className="landing-cta"><Link className="btn btn-dark" to="/login">Login</Link><Link className="btn btn-dark" to="/register">Register</Link></div>}
          <p className="small">{TOTAL_LEVELS} solver-verified levels · Rewarded ads are always optional.</p>
        </div>
        <div className="landing-art" aria-hidden="true">
          <div className="rock" />
          <Portal className="hero-portal" />
          <WormMascot className="hero-worm" />
          <span className="a1"><AppleIcon size={84} /></span>
          <span className="a2"><AppleIcon size={56} /></span>
        </div>
      </div>
    </div>
  );
}
