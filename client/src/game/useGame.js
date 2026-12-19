import { useCallback, useEffect, useRef, useState } from 'react';
import { createState, step, applyUndo, replay, UNDO_TOKEN, TIME_BONUS_SECONDS } from './core/engine';
import { getLevel } from './core/levels';
import * as games from '../services/gameService';
import { watchAdForReward } from '../services/rewardService';
import { PLACEMENT } from '../economy/rewardTypes';
import { calcStars } from './core/scoring';
import { GAME_STATE, canPlay, deriveState } from './stateMachine';

// Game state machine: LOADING -> READY -> PLAYING -> (FAILED | OUT_OF_MOVES | REWARD_PENDING -> COMPLETED)
// FAILED/OUT_OF_MOVES -> (revive / extra moves) -> PLAYING ; ERROR on network problems.
// Reward state (offered/requested/ad_started/...) lives on the server and in rewardService, never here.
export function useGame(levelId, { onEvent, daily = false, custom = null, level: given } = {}) {
  const level = given || getLevel(levelId);
  const [phase, setPhase] = useState('LOADING');
  const [gs, setGs] = useState(null);
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [hint, setHint] = useState(null);
  const [undos, setUndos] = useState(0);
  const [paused, setPaused] = useState(false);
  const [endReported, setEndReported] = useState(false);
  const [pulse, setPulse] = useState(null);
  const pulseTimer = useRef(null);
  // Timed levels: the clock starts on the first move. Server enforces a generous upper bound (see README).
  const clock = useRef({ start: null, budget: level?.timeLimit || 0, apples0: 0 });
  const [timeLeft, setTimeLeft] = useState(level?.timeLimit ?? null);
  const flashState = (name, ms) => {
    clearTimeout(pulseTimer.current);
    setPulse(name);
    pulseTimer.current = setTimeout(() => setPulse(null), ms);
  };
  const log = useRef([]);
  const hist = useRef([]);
  const gsRef = useRef(null);
  const initToken = useRef(0);
  const cb = useRef(onEvent);
  cb.current = onEvent;
  const emit = (name, data) => cb.current?.(name, data);

  const commit = (s) => {
    gsRef.current = s;
    setGs(s);
  };

  const init = useCallback(async () => {
    const token = ++initToken.current;
    setPhase('LOADING');
    setError('');
    const fresh = (next) => {
      log.current = [];
      hist.current = [];
      setUndos(0);
      setResult(null);
      setHint(null);
      setEndReported(false);
      clock.current = { start: null, budget: level?.timeLimit || 0, apples0: 0 };
      setTimeLeft(level?.timeLimit ?? null);
      setSession(next);
      commit(createState(level));
      setPhase('READY');
    };
    try {
      const d = await games.startSession(levelId, daily, custom);
      if (token !== initToken.current) return;
      fresh(d.session);
    } catch (e) {
      if (token !== initToken.current) return;
      // No connection: offline practice. Nothing is saved or rewarded (rewards need the server).
      if (e.status === 0 && !daily && !custom) return fresh({ offline: true, sessionId: null, levelId, undoAllowance: 1, hintCredits: 0 });
      setError(e.message);
      setPhase('ERROR');
    }
  }, [levelId, level, daily, custom]);

  useEffect(() => {
    if (level) init();
    return () => {
      initToken.current++;
    };
  }, [init, level]);

  const patchSession = (p) => setSession((s) => (s ? { ...s, ...p } : s));

  const submitCompletion = useCallback(async (sid) => {
    setPhase('REWARD_PENDING');
    try {
      const d = await games.completeLevel(sid, log.current);
      setResult(d);
      patchSession(d.session);
      setPhase('COMPLETED');
      emit('completed', d);
    } catch (e) {
      setError(e.message);
      setPhase('ERROR_SUBMIT');
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const move = useCallback(
    (dir) => {
      const s = gsRef.current;
      if (!s || !session || paused) return;
      if (!canPlay(phase)) return;
      const res = step(level, s, dir);
      if (log.current.length < 3500) log.current.push(dir);
      if (res.ok) hist.current.push(s);
      commit(res.state);
      setHint((h) => (h && res.ok && h[0] === dir ? (h.length > 1 ? h.slice(1) : null) : res.ok ? null : h));
      if (phase === 'READY') setPhase('PLAYING');
      if (level.timeLimit && !clock.current.start) clock.current.start = Date.now();
      emit(res.event, { before: s, after: res.state });
      if (res.ok) flashState(['apple', 'golden', 'mega', 'mystery', 'time'].includes(res.event) ? GAME_STATE.APPLE_COLLECTED : GAME_STATE.MOVING, 160);
      if (res.state.status === 'completed' && session.offline) {
        setPhase('COMPLETED');
        emit('completed', { result: { stars: calcStars(level, res.state) } });
      } else if (res.state.status === 'completed') submitCompletion(session.sessionId);
      else if (res.state.status === 'failed' || res.state.status === 'out_of_moves') {
        setPhase(res.state.status === 'failed' ? 'FAILED' : 'OUT_OF_MOVES');
        setEndReported(false);
        if (session.offline) return;
        games.reportFail(session.sessionId, log.current).then((d) => patchSession(d.session)).catch(() => {}).finally(() => setEndReported(true));
      }
    },
    [level, session, phase, paused, submitCompletion] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Countdown for timed levels. When it hits zero the run fails with reason 'time' (the server re-checks).
  useEffect(() => {
    if (!level?.timeLimit || phase !== 'PLAYING' || paused) return undefined;
    const tick = () => {
      const c = clock.current;
      const s = gsRef.current;
      if (!c.start || !s || s.status !== 'playing') return;
      const rem = c.budget + ((s.timeApples || 0) - c.apples0) * TIME_BONUS_SECONDS - (Date.now() - c.start) / 1000;
      setTimeLeft(Math.max(0, rem));
      if (rem > 0) return;
      commit({ ...s, status: 'failed', reason: 'time', lastEvent: 'fail' });
      setPhase('FAILED');
      setEndReported(false);
      emit('fail', { after: s });
      if (session?.offline) return;
      games.reportFail(session.sessionId, log.current, true).then((d) => patchSession(d.session)).catch(() => {}).finally(() => setEndReported(true));
    };
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [level, phase, paused, session]); // eslint-disable-line react-hooks/exhaustive-deps

  const allowance = session ? session.undoAllowance - undos : 0;

  const undo = useCallback(() => {
    if (!canPlay(phase)) return 'IDLE';
    if (!hist.current.length) return 'NOTHING';
    if (allowance <= 0) return 'PAY';
    const prev = hist.current.pop();
    commit(applyUndo(gsRef.current, prev));
    log.current.push(UNDO_TOKEN);
    setUndos((n) => n + 1);
    setHint(null);
    emit('undo');
    return 'OK';
  }, [phase, allowance]); // eslint-disable-line react-hooks/exhaustive-deps

  const purchaseUndo = useCallback(async () => {
    const d = await games.buyUndo(session.sessionId);
    patchSession(d.session);
    return d;
  }, [session]);

  const getHint = useCallback(
    async (method) => {
      const d = await games.requestHint(session.sessionId, log.current, method);
      setHint(d.path);
      setSession((s) => ({ ...s, hintsUsed: (s.hintsUsed || 0) + 1, hintCredits: method === 'credit' ? Math.max(0, s.hintCredits - 1) : s.hintCredits }));
      emit('hint');
      return d;
    },
    [session] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---- rewarded features (server verifies and grants; we only apply the verified result) ----
  const revive = useCallback(async () => {
    setPhase('REVIVE_PENDING');
    try {
      await games.reportFail(session.sessionId, log.current).catch(() => {}); // idempotent: make sure the server saw the failure
      const r = await watchAdForReward({ placement: PLACEMENT.REVIVE, sessionId: session.sessionId });
      const rp = replay(level, r.checkpointMoves, r.session.extraMoves);
      log.current = r.checkpointMoves.slice();
      hist.current = rp.history;
      setUndos(rp.undos);
      commit(rp.state);
      if (level.timeLimit) {
        // a revive gives back half the clock (the server grants the same extra time)
        clock.current = { start: Date.now(), budget: Math.ceil(level.timeLimit / 2), apples0: rp.state.timeApples || 0 };
        setTimeLeft(clock.current.budget);
      }
      patchSession(r.session);
      setHint(null);
      setPhase('PLAYING');
      flashState(GAME_STATE.REVIVED, 900);
      emit('revived', r);
      return r;
    } catch (e) {
      setPhase('FAILED');
      throw e;
    }
  }, [session, level]); // eslint-disable-line react-hooks/exhaustive-deps

  const extraMoves = useCallback(async () => {
    setPhase('REVIVE_PENDING');
    try {
      const r = await watchAdForReward({ placement: PLACEMENT.EXTRA_MOVES, sessionId: session.sessionId });
      const s = gsRef.current;
      commit({ ...s, status: 'playing', reason: null, extra: s.extra + r.amount, lastEvent: null });
      patchSession(r.session);
      setPhase('PLAYING');
      emit('booster', r);
      return r;
    } catch (e) {
      setPhase('OUT_OF_MOVES');
      throw e;
    }
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  const purchaseBooster = useCallback(async () => {
    const d = await games.buyBooster(session.sessionId);
    patchSession(d.session);
    return d;
  }, [session]);

  const watchFor = useCallback(
    async (placement) => {
      const r = await watchAdForReward({ placement, sessionId: session.sessionId });
      if (r.session) patchSession(r.session);
      return r;
    },
    [session]
  );

  return {
    level, phase, state: deriveState(phase, paused, pulse), purchaseBooster, gs, session, error, result, hint, undos, allowance, paused, setPaused, endReported,
    timeLeft, move, undo, purchaseUndo, getHint, revive, extraMoves, watchFor, restart: init, retrySubmit: () => submitCompletion(session.sessionId),
    patchResult: (p) => setResult((r) => (r ? { ...r, ...p } : r)),
    moveCount: log.current.length,
  };
}
