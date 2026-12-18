import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTitle } from '../hooks/useTitle';
import { TOTAL_LEVELS } from '../game/core/levels';
import WormMascot from '../components/WormMascot';
import { Portal } from '../components/Art';
import { WORLD_NAMES, worldOfLevel } from '../economy/cosmetics';
import { getLeaderboard, getAchievements, getChallenge, getEvent } from '../services/gameService';
import { getDaily, claimDaily } from '../services/rewardService';
import * as audio from '../game/audio';

// Player level is derived from the server-held total score (1 level per 1,000 points).
const XP_PER_LEVEL = 1000;

export default function Dashboard() {
  useTitle('Home');
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [rank, setRank] = useState(null);
  const [daily, setDaily] = useState(null);
  const [badges, setBadges] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const [event, setEvent] = useState(null);
  useEffect(() => {
    refresh();
    getAchievements().then((d) => setBadges(`${d.achievements.filter((a) => a.unlocked).length}/${d.achievements.length}`)).catch(() => {});
    getChallenge().then(setChallenge).catch(() => {});
    getEvent().then((d) => setEvent(d.event)).catch(() => {});
    getLeaderboard('all').then((d) => setRank(d.me?.rank || null)).catch(() => {});
    getDaily().then(setDaily).catch(() => {});
  }, [refresh]);
  const claim = async () => {
    try {
      const r = await claimDaily();
      audio.play('coin');
      toast({ kind: 'success', title: `Daily reward: +${r.coins} coins`, text: `${r.streak}-day streak` });
      setDaily(await getDaily());
      refresh();
    } catch (e) { toast({ kind: 'error', title: e.message }); }
  };
  const lvl = Math.min(user.currentLevel, TOTAL_LEVELS);
  const xp = user.totalScore % XP_PER_LEVEL;
  return (
    <div className="home">
      <div className="panel home-side">
        <div className="home-face"><WormMascot skin={user.cosmetics?.skin} hat={user.cosmetics?.hat} accessory={user.cosmetics?.accessory} /></div>
        <h2>{user.name}</h2>
        <small>Player level {Math.floor(user.totalScore / XP_PER_LEVEL) + 1}</small>
        <div className="bar" role="progressbar" aria-valuenow={xp} aria-valuemax={XP_PER_LEVEL}><div style={{ width: `${(xp / XP_PER_LEVEL) * 100}%` }} /></div>
        <small>{xp} / {XP_PER_LEVEL} XP</small>
        <Link className="btn btn-dark" to="/wardrobe">👒 Wardrobe</Link>
      </div>
      <div className="home-main">
        {event && <div className="panel row-tile event"><span className="ic" aria-hidden="true">🎉</span><div><b>{event.name}</b><small>+{event.bonusPercent}% coins on every level you complete</small></div></div>}
        <div className="tiles3">
          {[['⭐', user.totalStars, 'Stars'], ['🍎', user.applesCollected.toLocaleString(), 'Apples'], ['🏆', rank ? `#${rank}` : '—', 'Rank']].map(([ic, v, l]) => (
            <div key={l} className="panel tile"><span className="ic" aria-hidden="true">{ic}</span><b>{v}</b><small>{l}</small></div>
          ))}
        </div>
        <div className="panel home-stats">
          {[['Coins', user.coins], ['Total score', user.totalScore], ['Levels done', `${user.completedLevels}/${TOTAL_LEVELS}`], ['Rewarded ads', user.rewardedAdsWatched], ['Best streak', user.bestStreak], ['Achievements', badges ?? '…']].map(([l, v]) => (
            <div key={l}><b>{v.toLocaleString()}</b><small>{l}</small></div>
          ))}
        </div>
        <div className="card continue">
          <div>
            <p className="muted">World {worldOfLevel(lvl) + 1} · {WORLD_NAMES[worldOfLevel(lvl)]}</p>
            <h1>Level {lvl}</h1>
            <Link className="btn btn-primary btn-xl" to={`/game/${lvl}`}>▶ Continue Playing</Link>
          </div>
          <Portal />
        </div>
        <div className="pair">
          <div className="panel row-tile"><span className="ic" aria-hidden="true">🔥</span><div><b>Daily Streak</b><small>{daily ? `${daily.streak} day${daily.streak === 1 ? '' : 's'}` : '…'}</small></div></div>
          <div className="panel row-tile"><span className="ic" aria-hidden="true">🎁</span><div><b>Daily Reward</b><small>{daily ? (daily.claimedToday ? 'Claimed today' : `${daily.todayCoins} coins ready`) : '…'}</small></div>{daily && !daily.claimedToday && <button className="btn btn-yellow btn-sm" onClick={claim}>Claim</button>}</div>
        </div>
        <div className="panel row-tile"><span className="ic" aria-hidden="true">🍎</span><div><b>Daily Apple Challenge</b><small>{challenge ? (challenge.claimedToday ? 'Reward claimed today · play again for fun' : `Win ${challenge.coins} coins within ${challenge.moveLimit} moves`) : '…'}</small></div><Link className="btn btn-yellow btn-sm" to="/challenge">Play</Link></div>
        <div className="quad">
          {[['/rewards', '🎁 Rewards'], ['/achievements', '🎖️ Badges'], ['/leaderboard', '🏆 Ranks'], ['/wallet', '👛 Wallet']].map(([to, l]) => <Link key={to} to={to} className="card quick">{l}</Link>)}
        </div>
      </div>
    </div>
  );
}
