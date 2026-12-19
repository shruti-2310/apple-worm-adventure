import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTitle } from '../hooks/useTitle';
import { TOTAL_LEVELS } from '../game/core/levels';
import WormMascot from '../components/WormMascot';
import { GAME_NAME } from '../config/gameConfig';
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
  const playerLevel = Math.floor(user.totalScore / XP_PER_LEVEL) + 1;
  return (
    <div className="home2">
      <div className="h2-hero">
        <div className="h2-sign"><b>{GAME_NAME}</b><small>Play · Collect · Explore</small></div>
        <div className="h2-worm">
          <WormMascot skin={user.cosmetics?.skin} hat={user.cosmetics?.hat} accessory={user.cosmetics?.accessory} />
          <span className="h2-stump" aria-hidden="true" />
        </div>
      </div>
      <div className="h2-main">
        <div className="card h2-welcome">
          <div className="h2-who">
            <div className="h2-ava" aria-hidden="true"><WormMascot skin={user.cosmetics?.skin} /></div>
            <div>
              <h2>Welcome back, {user.name}!</h2>
              <span className="h2-rank">👑 {rank ? `Rank #${rank}` : 'Unranked'} · Player level {playerLevel}</span>
            </div>
          </div>
          <div className="h2-stats">
            {[['⭐', user.totalStars, 'Total stars'], ['🏆', user.totalScore.toLocaleString(), 'Total score'], ['🎖️', badges ?? '…', 'Badges']].map(([ic, v, l]) => (
              <div key={l}><span className="ic" aria-hidden="true">{ic}</span><b>{v}</b><small>{l}</small></div>
            ))}
          </div>
          <div className="bar" role="progressbar" aria-label="XP to next level" aria-valuenow={xp} aria-valuemax={XP_PER_LEVEL}><div style={{ width: `${(xp / XP_PER_LEVEL) * 100}%` }} /></div>
          <div className="h2-cont">
            <Link className="btn btn-yellow" to={`/game/${lvl}`}>Continue playing ▶</Link>
            <small>World {worldOfLevel(lvl) + 1} · {WORLD_NAMES[worldOfLevel(lvl)]} · Level {lvl}</small>
          </div>
        </div>
        {event && <div className="panel h2-event"><span aria-hidden="true">🎉</span><div><b>{event.name}</b><small>+{event.bonusPercent}% coins on every level you complete</small></div></div>}
        <div className="h2-row">
          <div className="card h2-tile"><span className="ic" aria-hidden="true">🔥</span><div><b>Daily streak</b><small>{daily ? `${daily.streak} day${daily.streak === 1 ? '' : 's'}` : '…'}</small></div></div>
          <div className="card h2-tile"><span className="ic" aria-hidden="true">🎁</span><div><b>Daily reward</b><small>{daily ? (daily.claimedToday ? 'Claimed today' : `${daily.todayCoins} coins ready`) : '…'}</small></div>{daily && !daily.claimedToday && <button className="btn btn-yellow btn-sm" onClick={claim}>Claim</button>}</div>
          <div className="card h2-tile"><span className="ic" aria-hidden="true">🍎</span><div><b>Daily apple challenge</b><small>{challenge ? (challenge.claimedToday ? 'Claimed today · play for fun' : `Win ${challenge.coins} coins in ${challenge.moveLimit} moves`) : '…'}</small></div><Link className="btn btn-yellow btn-sm" to="/challenge">Play</Link></div>
        </div>
        <div className="panel home-stats">
          {[['Coins', user.coins], ['Apples', user.applesCollected], ['Levels done', `${user.completedLevels}/${TOTAL_LEVELS}`], ['Rewarded ads', user.rewardedAdsWatched], ['Best streak', user.bestStreak]].map(([l, v]) => (
            <div key={l}><b>{v.toLocaleString()}</b><small>{l}</small></div>
          ))}
        </div>
      </div>
    </div>
  );
}
