import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import { useAudioPrefs } from '../hooks/useAudioPrefs';
import * as audio from '../game/audio';
import { SIM_FAIL_KEY } from '../components/AdHost';
import { useEffect, useState } from 'react';
import { getHistory } from '../services/gameService';
import { GAME_NAME } from '../config/gameConfig';
import Icon from '../components/Icon';
import { WormFace, WormBar } from '../components/RewardArt';
import { TOTAL_LEVELS } from '../game/core/levels';

function History() {
  const [rows, setRows] = useState(null);
  const [all, setAll] = useState(false);
  useEffect(() => { getHistory().then((d) => setRows(d.history)).catch(() => setRows([])); }, []);
  if (!rows) return null;
  return (
    <section className="lb-list prof-hist" aria-label="Game history">
      <h3 className="cp-tab">📖 Game history</h3>
      {!rows.length && <p className="lb-empty">No completed games yet. Finish a level and it will appear here.</p>}
      {(all ? rows : rows.slice(0, 5)).map((r) => (
        <div key={r.id} className="lb-row ph">
          <b className="n">{r.daily ? 'Daily' : r.custom ? 'Custom' : `L${r.levelId}`}</b>
          <span className="nm">{r.score.toLocaleString()} pts<small className="hs">{new Date(r.completedAt).toLocaleDateString()} · {r.moves} moves · {r.apples} apples</small></span>
          <span className="stars">{'★'.repeat(r.stars) || '–'}</span>
          <b className="sc2">+{r.coinsEarned} 🪙</b>
        </div>
      ))}
      {rows.length > 5 && <button className="btn btn-yellow lb-cta" onClick={() => setAll((v) => !v)}>{all ? 'Show less' : `Show all ${rows.length} games`}</button>}
    </section>
  );
}

export function Profile() {
  useTitle('Profile');
  const { user } = useAuth();
  const pct = Math.round((user.completedLevels / TOTAL_LEVELS) * 100);
  const stats = [['🗺️', 'Levels', `${user.completedLevels}/${TOTAL_LEVELS}`], ['⭐', 'Stars', user.totalStars], ['🏆', 'Score', user.totalScore.toLocaleString()], ['🍎', 'Apples', user.applesCollected], ['🪙', 'Coins', user.coins.toLocaleString()], ['🔥', 'Streak', `${user.dailyStreak} (best ${user.bestStreak})`]];
  return (
    <div className="fill prof">
      <section className="prof-hero">
        <div className="prof-ava"><WormFace name={user.name} hat="crown" size={120} clip /></div>
        <div className="prof-id">
          <span className="rw-eyebrow">Player profile</span>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          <small>Playing since {new Date(user.createdAt).toLocaleDateString()}</small>
          <div className="prof-prog"><WormBar pct={pct} /><span>{pct}% of the adventure done</span></div>
        </div>
      </section>
      <section className="cp-board prof-stats" aria-label="Stats">
        <h3 className="cp-tab">📊 My stats</h3>
        <div className="prof-grid">
          {stats.map(([ic, l, v]) => <div key={l} className="prof-stat"><span className="ic" aria-hidden="true">{ic}</span><b>{v}</b><small>{l}</small></div>)}
        </div>
      </section>
      <div className="rw-tabs prof-links"><Link to="/wallet"><span aria-hidden="true">👛</span>Wallet</Link><Link to="/achievements"><span aria-hidden="true">🎖️</span>Achievements</Link><Link to="/rewards"><span aria-hidden="true">🎁</span>Rewards</Link></div>
      <History />
    </div>
  );
}

function Toggle({ label, on, onChange, hint, icon }) {
  return (
    <label className={`toggle-row set-row ${on ? 'is-on' : ''}`}>
      <span className="set-ic" aria-hidden="true">{icon}</span>
      <span className="set-tx"><b>{label}</b>{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <i className="switch" aria-hidden="true" />
    </label>
  );
}

export function Settings() {
  useTitle('Settings');
  const prefs = useAudioPrefs();
  const [fail, setFail] = useState(() => { try { return localStorage.getItem(SIM_FAIL_KEY) === '1'; } catch { return false; } });
  return (
    <div className="fill set">
      <section className="cp-board set-board" aria-label="Sound">
        <h3 className="cp-tab">🔊 Sound</h3>
        <Toggle icon="🎵" label="Music" on={prefs.music} onChange={(v) => { audio.unlockAudio(); audio.setMusic(v); }} hint="Gentle background loop" />
        <Toggle icon="🔔" label="Sound effects" on={prefs.sound} onChange={(v) => { audio.setSound(v); audio.play('click'); }} hint="Clicks, apples, rewards" />
      </section>
      <section className="cp-board set-board" aria-label="Developer">
        <h3 className="cp-tab">🛠️ Developer demo</h3>
        <Toggle icon="🎬" label="Simulate ad load failure" on={fail} hint="Shows the 'Unable to load reward ad' path" onChange={(v) => { setFail(v); try { localStorage.setItem(SIM_FAIL_KEY, v ? '1' : '0'); } catch { /* ignore */ } }} />
      </section>
      <p className="set-foot">{GAME_NAME} preferences are saved on this device.</p>
      <div className="rw-tabs prof-links"><Link to="/help"><span aria-hidden="true">❓</span>Help</Link><Link to="/profile"><span aria-hidden="true">👤</span>Profile</Link></div>
    </div>
  );
}

export function Help() {
  useTitle('Help');
  const items = [
    ['How do I play?', 'Each key press, swipe or tap moves the worm ONE step (it never moves by itself). Gravity is on: if nothing solid is under the worm, it falls. Eat apples to grow longer (a long worm can bridge gaps and climb), then reach the glowing portal. The portal only opens once the level objective is complete.'],
    ['What kills my worm?', 'Its own body, thorns, pits, saw blades, and falling off the bottom into the lava. Solid ground and closed gates just block you. Reversing straight back into your neck is ignored.'],
    ['What are the objectives?', 'Classic (eat all), Collection (eat N), Length (grow to N), Rescue (save ladybugs), Key & Gate, Limited Moves, and Perfect Route (no bumping into anything).'],
    ['What is a moving block?', 'A wooden block that slides back and forth after each move. You cannot pass through it, but you can stand on it.'],
    ['What is a mystery apple?', 'The apple with a question mark: it gives extra length, bonus score or extra moves.'],
    ['What does jelly do?', 'In Candy Land, moving sideways onto jelly springs your worm\'s head up, so you can reach higher places.'],
    ['What does ice do?', 'In Frozen Valley, moving sideways onto ice makes your worm slide until the ice ends or something blocks the way.'],
    ['What are the new obstacles?', 'Teleporters move your head to the other swirl. A switch opens or closes the red door. A pressure plate holds the blue door open only while your body or a block rests on it. One-way gates let you pass in the arrow direction only. Stone blocks can be pushed sideways and they fall like you do.'],
    ['What are stars?', 'Finish within a couple of moves of the optimal route for 3 stars. Using a revive caps you at 2 stars.'],
    ['Do I have to watch ads?', 'Never. Every level can be completed without ads. Rewarded ads are optional: revive after a failure, double score or coins after a level, extra moves when you run out, a free hint, or a booster.'],
    ['Why was my ad reward refused?', 'Rewards are verified by the server and capped per level, session, hour and day, with a short cooldown between ads. Closing an ad early or a failed ad grants nothing and costs you nothing.'],
    ['Score or coins?', 'Score ranks you on the leaderboard. Coins are spendable on hints, extra undos, the Magic Booster and cosmetics. They are tracked separately.'],
    ['What is the Daily Apple Challenge?', 'One puzzle per day with a move limit. The first win of the day pays coins (an optional rewarded ad can double them). It does not change your stars, unlocked levels or leaderboard score.'],
    ['How do friends work?', 'Open Ranks, choose Friends, and share your friend code. Adding a friend\'s code puts them on your friends board.'],
    ['Can I play offline?', 'On an installed or already loaded app you can practise levels without a connection. Progress, coins and rewards are only given when the server is reachable.'],
  ];
  return (
    <div className="fill narrow">
      <p className="lead">How to play {GAME_NAME}</p>
      <div className="help-list">
        {items.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p className="muted">{a}</p></details>)}
      </div>
    </div>
  );
}

export function NotFound() {
  useTitle('Not found');
  return <div className="center card pad fill narrow"><Icon name="help" size={40} /><h2>Page not found</h2><Link className="btn btn-primary" to="/">Go home</Link></div>;
}
