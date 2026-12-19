import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { getLevel, dailyLevel } from '../game/core/levels';
import { getChallenge, getCustomLevel, requestInterstitial } from '../services/gameService';
import { objectiveProgress, parseLevel } from '../game/core/engine';
import { useGame } from '../game/useGame';
import { GAME_NAME } from '../config/gameConfig';
import BoardSky from '../components/BoardSky';
import Board from '../components/Board';
import { AppleIcon } from '../components/Art';
import Icon from '../components/Icon';
import LoadingScreen from '../components/LoadingScreen';
import { ParticleLayer } from '../components/Particles';
import { ReviveModal, OutOfMovesModal, HintModal, UndoModal, CompleteModal, RewardClaimed, OfflineModal, SponsorBreak } from '../components/GameModals';
import { Modal } from '../components/bits';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useEconomy } from '../context/EconomyContext';
import { AdFlowError } from '../services/rewardService';
import { PLACEMENT } from '../economy/rewardTypes';
import { skinSpec, skinVars, artOfLevel, WORLD_SKIN } from '../economy/cosmetics';
import * as audio from './../game/audio';
import { useTitle } from '../hooks/useTitle';
import { useAudioPrefs } from '../hooks/useAudioPrefs';

const KEYMAP = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R' };

export default function GamePage() {
  const { levelId } = useParams();
  const id = Number(levelId);
  const level = getLevel(id);
  if (!level) return <div className="page center"><h2>Level not found</h2><Link className="btn btn-primary" to="/levels">Back to levels</Link></div>;
  return <GameInner key={id} id={id} />;
}

export function Challenge() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { getChallenge().then(setInfo).catch((e) => setError(e.message)); }, []);
  if (error) return <LoadingScreen text={error}><Link className="btn btn-primary" to="/dashboard">Back home</Link></LoadingScreen>;
  if (!info) return <LoadingScreen text="Preparing today's challenge…" />;
  const level = dailyLevel(info.day);
  return <GameInner key={info.day} id={level.id} daily={level} />;
}

export function CustomPlay() {
  const { customId } = useParams();
  const [level, setLevel] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { getCustomLevel(customId).then((d) => setLevel(d.level)).catch((e) => setError(e.message)); }, [customId]);
  if (error) return <LoadingScreen text={error}><Link className="btn btn-primary" to="/levels">Back to levels</Link></LoadingScreen>;
  if (!level) return <LoadingScreen />;
  return <GameInner key={customId} id={1} special={level} custom={customId} />;
}

// What a new obstacle does, shown above the board on levels that use it.
const TIPS = [
  [/J/, '🍬 Jelly is bouncy: move sideways onto it and your head springs up.'],
  [/I/, '❄️ Ice is slippery: you slide until it ends or something stops you.'],
  [/T/, '🌀 Teleporter: go into one swirl, come out of the other.'],
  [/X/, '🕹️ The switch opens and closes the red door.'],
  [/Q/, '🔵 The blue door stays open only while something rests on the plate.'],
  [/[<>]/, '➡️ One-way gate: you can only pass in the arrow direction.'],
  [/O/, '📦 Push the stone block sideways.'],
  [/Y/, '⏱️ Time apple: eat it for +5 seconds on the clock (it is never required).'],
  [/V/, '🌀 Rotating spikes are deadly on every second move. Watch the blades: red means danger.'],
  [/H/, '🧱 Breakable brick: only a worm of length 4 or more can smash through. Eat an apple first!'],
];

function GameInner({ id, daily, special = daily, custom = null }) {
  const nav = useNavigate();
  const toast = useToast();
  const { user, patchUser, refresh } = useAuth();
  const { config } = useEconomy();
  const prefs = useAudioPrefs();
  const particles = useRef(null);
  const confetti = useRef(null);
  const [fx, setFx] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null); // 'hint' | 'undo'
  const [claimed, setClaimed] = useState(null);
  const [sponsor, setSponsor] = useState(null); // path to open after an interstitial
  const level = special || getLevel(id);
  const label = daily ? 'Daily' : custom ? 'Custom' : `Level ${id}`;
  useTitle(daily ? 'Daily Challenge' : custom ? level.name : `Level ${id}`);

  const flash = (name, ms = 450) => {
    setFx(name);
    setTimeout(() => setFx(''), ms);
  };
  const burstAtHead = (s, kind, n) => {
    const p = parseLevel(level);
    const [r, c] = s.worm[0];
    particles.current?.burst(((c + 0.5) / p.cols) * 100, ((r + 0.5) / p.rows) * 100, kind, n);
  };

  const onEvent = useCallback((name, data) => {
    switch (name) {
      case 'move': audio.play('move'); if (data.after.broken !== data.before.broken) { audio.play('golden'); burstAtHead(data.after, 'apple', 12); } break;
      case 'time': audio.play('coin'); burstAtHead(data.after, 'coin', 12); break;
      case 'apple': audio.play('apple'); burstAtHead(data.after, 'apple', 10); break;
      case 'golden': audio.play('golden'); burstAtHead(data.after, 'golden', 16); break;
      case 'mega': case 'mystery': audio.play('golden'); burstAtHead(data.after, 'golden', 14); break;
      case 'key': case 'rescue': audio.play('coin'); burstAtHead(data.after, 'coin', 10); break;
      case 'wall': case 'gate': case 'brick': case 'block': case 'portal_closed': case 'neck': audio.play('blocked'); flash('shake', 260); break;
      case 'fail': audio.play('fail'); flash('shake', 500); break;
      case 'portal': audio.play('portal'); burstAtHead(data.after, 'portal', 20); break;
      case 'completed': audio.play('complete'); confetti.current?.burst(50, 35, 'confetti', 24); setTimeout(() => confetti.current?.burst(30, 30, 'confetti', 20), 250); [1, 2, 3].forEach((n) => n <= data.result.stars && setTimeout(() => audio.play('star'), 350 * n)); break;
      case 'undo': audio.play('click'); break;
      case 'hint': audio.play('hint'); break;
      case 'revived': audio.play('revive'); flash('revive', 900); particles.current?.burst(50, 50, 'revive', 20); break;
      case 'booster': audio.play('booster'); break;
      default: break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  const g = useGame(id, { onEvent, daily: !!daily, custom, level });
  const { gs, session, phase } = g;

  // keep the wallet in the navbar/HUD fresh after the server grants rewards
  const syncUser = useCallback(() => refresh(), [refresh]);

  // ---------- input: keyboard, swipe, click ----------
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input,textarea')) return;
      audio.unlockAudio();
      if (e.key === 'Escape') return level.timeLimit ? undefined : g.setPaused((p) => !p); // a clock cannot be paused
      if (e.key === 'z' || e.key === 'Z') return handleUndo();
      const d = KEYMAP[e.key];
      if (d) {
        e.preventDefault();
        g.move(d);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const touch = useRef(null);
  const onTouchStart = (e) => {
    audio.unlockAudio();
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e) => {
    const t = touch.current;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x;
    const dy = e.changedTouches[0].clientY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    g.move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U');
  };
  const onClickCell = (row, col) => {
    if (!gs) return;
    const [hr, hc] = gs.worm[0];
    const dr = row - (hr + 0.5);
    const dc = col - (hc + 0.5);
    if (Math.abs(dr) < 0.5 && Math.abs(dc) < 0.5) return;
    g.move(Math.abs(dc) > Math.abs(dr) ? (dc > 0 ? 'R' : 'L') : dr > 0 ? 'D' : 'U');
  };

  // ---------- actions ----------
  const guard = async (fn) => {
    setBusy(true);
    try {
      return await fn();
    } catch (e) {
      const msg = e instanceof AdFlowError ? (e.code === 'AD_CLOSED' ? 'Reward not completed.' : e.code === 'AD_FAILED' ? 'Unable to load reward ad. Please try again.' : e.message) : e.message;
      toast({ kind: 'error', title: msg });
      return null;
    } finally {
      setBusy(false);
    }
  };

  function handleUndo() {
    const r = g.undo();
    if (r === 'PAY' && session?.offline) toast({ title: 'No more undos while offline' });
    else if (r === 'PAY') setDialog('undo');
    else if (r === 'NOTHING') toast({ title: 'Nothing to undo yet' });
  }
  // The server decides whether a (rare, skippable) interstitial may appear before the next level.
  const goNext = async () => {
    const to = `/game/${g.result.result.nextLevel}`;
    const d = session?.offline ? null : await requestInterstitial().catch(() => null);
    if (d?.show) setSponsor({ to, seconds: d.seconds }); else nav(to);
  };
  const doRevive = () => guard(async () => { const r = await g.revive(); patchUser({ coins: r.balance }); syncUser(); toast({ kind: 'success', title: 'Revived! Back to your last safe state.' }); });
  const doExtra = () => guard(async () => { const r = await g.extraMoves(); patchUser({ coins: r.balance }); toast({ kind: 'success', title: `+${r.amount} moves` }); });
  const hintVia = (method) => guard(async () => { const d = await g.getHint(method); patchUser({ coins: d.balance }); setDialog(null); });
  const hintAd = () => guard(async () => { const r = await g.watchFor(PLACEMENT.HINT); patchUser({ coins: r.balance }); await g.getHint('credit').then((d) => patchUser({ coins: d.balance })); setDialog(null); });
  const undoCoins = () => guard(async () => { const d = await g.purchaseUndo(); patchUser({ coins: d.balance }); setDialog(null); audio.play('booster'); });
  const undoAd = () => guard(async () => { const r = await g.watchFor(PLACEMENT.BOOSTER); patchUser({ coins: r.balance }); setDialog(null); audio.play('booster'); toast({ kind: 'success', title: `+${r.amount} undos unlocked` }); });
  const boosterCoins = () => guard(async () => { const d = await g.purchaseBooster(); patchUser({ coins: d.balance }); setDialog(null); audio.play('booster'); toast({ kind: 'success', title: `+${d.amount} undos unlocked` }); });
  const doubleScore = () => guard(async () => {
    const r = await g.watchFor(PLACEMENT.DOUBLE_SCORE);
    audio.play('double');
    confetti.current?.burst(50, 40, 'golden', 24);
    refresh();
    toast({ kind: 'success', title: `Score doubled: ${r.session.finalScore.toLocaleString()}` });
  });
  const doubleCoins = () => guard(async () => {
    const r = await g.watchFor(PLACEMENT.DOUBLE_COINS);
    audio.play('double'); audio.play('coin');
    confetti.current?.burst(50, 45, 'coin', 24);
    patchUser({ coins: r.balance });
    setClaimed({ amount: r.amount, balance: r.balance });
    r.achievements?.length && r.achievements.forEach((a) => toast({ kind: 'success', title: `Achievement: ${a.name}`, text: `+${a.coins} coins` }));
  });

  // achievements from completion
  useEffect(() => {
    if (g.result?.achievements?.length) {
      audio.play('achievement');
      confetti.current?.burst(50, 30, 'achievement', 18);
      g.result.achievements.forEach((a) => toast({ kind: 'success', title: `Achievement unlocked: ${a.name}`, text: `+${a.coins} coins`, ms: 5000 }));
    }
    if (g.result?.user) patchUser(g.result.user);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.result]);

  // let the winning dance play before the result popups cover the board
  const won = gs?.status === 'completed';
  const [cheered, setCheered] = useState(false);
  useEffect(() => {
    if (!won) return undefined;
    const timer = setTimeout(() => setCheered(true), 1400);
    return () => { clearTimeout(timer); setCheered(false); };
  }, [won]);

  if (phase === 'LOADING') return <LoadingScreen text={`Loading level ${id}…`} />;
  if (phase === 'ERROR') return <LoadingScreen text={g.error}><button className="btn btn-primary" onClick={g.restart}>Try again</button><Link className="btn btn-link" to="/levels">Back to levels</Link></LoadingScreen>;
  if (!gs || !session) return <LoadingScreen />;

  const prog = objectiveProgress(level, gs);
  const limit = level.moveLimit ? level.moveLimit + gs.extra : null;
  const movesLeft = limit ? limit - gs.moves : null;
  const coins = user?.coins ?? 0;
  const hintCost = config?.costs?.hint ?? 50;
  const undoCost = config?.costs?.extraUndo ?? 40;

  // The board always wears the theme of the level being played (equipped backgrounds only re-tint the menus).
  const worldIdx = artOfLevel(id);
  const skinId = user?.cosmetics?.skin;
  const spec = !skinId || skinId === 'minty' ? WORLD_SKIN[worldIdx] : skinSpec(skinId);
  return (
    <div className="game-full" data-state={g.state} data-world={worldIdx} style={skinVars(spec)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <BoardSky />
      <header className="game-bar">
        <Link to="/levels" className="round-btn" aria-label="Back to levels" onClick={() => audio.play('click')}><Icon name="back" /></Link>
        <div className="game-hud" aria-label={`${GAME_NAME} level ${id}`}>
          <span>{label}</span>
          <span><small>Moves</small> {gs.moves}{limit ? `/${limit}` : ''}</span>
          <span title={prog.label}><AppleIcon size={22} /> {prog.have}/{prog.need}</span>
          {level.timeLimit != null && <span className={g.timeLeft != null && g.timeLeft <= 5 ? 'hud-timer low' : 'hud-timer'} title="Time left">⏱ {Math.ceil(g.timeLeft ?? level.timeLimit)}s</span>}
          <span><small>Score</small> {gs.score}</span>
          <span><Icon name="coin" size={18} /> {coins.toLocaleString()}</span>
        </div>
        <div>
          <button className="round-btn" onClick={() => audio.setMusic(!prefs.music)} aria-label="Toggle music" aria-pressed={prefs.music}><Icon name="music" className={prefs.music ? '' : 'off'} /></button>
          <button className="round-btn" onClick={() => audio.setSound(!prefs.sound)} aria-label="Toggle sound" aria-pressed={prefs.sound}><Icon name={prefs.sound ? 'sound' : 'mute'} /></button>
          {!level.timeLimit && <button className="round-btn" onClick={() => g.setPaused(true)} aria-label="Pause"><Icon name="pause" /></button>}
        </div>
      </header>
      <p className="goal-line">
        {level.name}{special ? '' : ` · ${level.difficulty}`}: {objectiveText(level)}
        {daily && ` Limit: ${level.moveLimit} moves.`}
        {level.timeLimit ? ` Timed: ${level.timeLimit}s, starts on your first move.` : ''}
        {session.offline && <span className="warn"> · Offline practice (not saved)</span>}
        {movesLeft != null && movesLeft <= 5 && gs.status === 'playing' && <span className="warn"> · {movesLeft} moves left!</span>}
      </p>

      <div className="stage">
        {TIPS.filter(([re]) => level.map.some((row) => re.test(row))).map(([, text]) => <p key={text} className="ice-tip">{text}</p>)}
        <div className="board-frame">
          <Board level={level} state={gs} skin={spec} hat={user?.cosmetics?.hat} accessory={user?.cosmetics?.accessory} hint={g.hint} fx={fx} onClickCell={onClickCell} particleRef={particles} />
        </div>
      </div>

      <div className="controls">
        <button className="ctl" onClick={handleUndo} aria-label="Undo"><Icon name="undo" /><span>Undo{g.allowance > 0 ? ` (${g.allowance})` : ''}</span></button>
        <button className="ctl" onClick={() => { audio.play('click'); if (session.offline) toast({ title: 'Hints need a connection' }); else setDialog('hint'); }} aria-label="Hint"><Icon name="bulb" /><span>Hint</span></button>
        <button className="ctl" onClick={() => { audio.play('click'); g.restart(); }} aria-label="Restart"><Icon name="restart" /><span>Restart</span></button>
      </div>

      <div className="dpad" aria-label="Direction buttons">
        <button onClick={() => g.move('U')} aria-label="Up" className="up"><Icon name="up" size={26} /></button>
        <button onClick={() => g.move('L')} aria-label="Left" className="left"><Icon name="left" size={26} /></button>
        <button onClick={() => g.move('R')} aria-label="Right" className="right"><Icon name="right" size={26} /></button>
        <button onClick={() => g.move('D')} aria-label="Down" className="down"><Icon name="down" size={26} /></button>
      </div>
      <p className="keys-help muted small">Arrow keys / WASD · swipe · click near the head · Z to undo</p>

      <ParticleLayer ref={confetti} fixed />

      {session.offline && (phase === 'FAILED' || phase === 'OUT_OF_MOVES' || (phase === 'COMPLETED' && cheered)) && <OfflineModal won={phase === 'COMPLETED'} onRestart={g.restart} onLevels={() => nav('/levels')} />}
      {!session.offline && phase === 'FAILED' && <ReviveModal g={g} busy={busy} onWatch={doRevive} onRestart={g.restart} />}
      {!session.offline && phase === 'OUT_OF_MOVES' && <OutOfMovesModal g={g} busy={busy} onWatch={doExtra} onRestart={g.restart} />}
      {phase === 'REVIVE_PENDING' && <Modal label="Working"><LoadingScreen text="Waiting for the reward…" /></Modal>}
      {phase === 'REWARD_PENDING' && cheered && <Modal label="Verifying"><LoadingScreen text="Verifying your run with the server…" /></Modal>}
      {phase === 'ERROR_SUBMIT' && (
        <Modal tone="danger" label="Error">
          <h2 className="modal-title">Couldn't save your run</h2>
          <p className="muted center">{g.error}</p>
          <button className="btn btn-primary btn-block" onClick={g.retrySubmit}>Retry</button>
          <button className="btn btn-secondary btn-block" onClick={g.restart}>Restart level</button>
        </Modal>
      )}
      {phase === 'COMPLETED' && cheered && g.result && (
        <CompleteModal g={g} coinsNow={coins} busy={busy} onDoubleScore={doubleScore} onDoubleCoins={doubleCoins}
          onNext={goNext} onReplay={g.restart} onLevels={() => nav('/levels')} />
      )}
      {dialog === 'hint' && <HintModal g={g} coins={coins} cost={hintCost} busy={busy} onClose={() => setDialog(null)} onCoins={() => hintVia('coins')} onCredit={() => hintVia('credit')} onWatch={hintAd} />}
      {dialog === 'undo' && <UndoModal g={g} coins={coins} cost={undoCost} busy={busy} onClose={() => setDialog(null)} onCoins={undoCoins} onBooster={boosterCoins} onWatch={undoAd} />}
      {sponsor && <SponsorBreak seconds={sponsor.seconds} onDone={() => nav(sponsor.to)} />}
      {claimed && <RewardClaimed amount={claimed.amount} balance={claimed.balance} onClose={() => setClaimed(null)} />}
      {g.paused && (
        <Modal label="Paused">
          <p className="eyebrow">{GAME_NAME}</p>
          <h2 className="modal-title">Paused</h2>
          <button className="btn btn-primary btn-block" onClick={() => g.setPaused(false)}><Icon name="play" size={18} /> Resume</button>
          <button className="btn btn-secondary btn-block" onClick={() => { g.setPaused(false); g.restart(); }}>Restart</button>
          <Link className="btn btn-secondary btn-block" to="/levels">Quit to levels</Link>
        </Modal>
      )}
    </div>
  );
}

function objectiveText(level) {
  const o = level.objective;
  switch (o.type) {
    case 'collection': return `Collect ${o.target} apples, then reach the portal.`;
    case 'length': return `Grow to length ${o.target}, then reach the portal.`;
    case 'rescue': return `Rescue ${o.target} ladybugs, then reach the portal.`;
    case 'key_gate': return 'Grab the key, eat every apple, then unlock the gate to the portal.';
    case 'limited_moves': return `Eat every apple and reach the portal within ${level.moveLimit} moves.`;
    case 'perfect_route': return 'Perfect route: eat every apple without bumping into anything.';
    default: return 'Eat every apple, then reach the portal.';
  }
}
