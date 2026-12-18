// Named gameplay states. `phase` (useGame) drives the flow; MOVING / APPLE_COLLECTED / REVIVED are
// short visual states layered over PLAYING, and PAUSED overrides everything.
export const GAME_STATE = Object.freeze(Object.fromEntries(
  ['LOADING', 'READY', 'PLAYING', 'MOVING', 'APPLE_COLLECTED', 'PAUSED', 'FAILED', 'OUT_OF_MOVES', 'REVIVE_PENDING', 'REVIVED', 'REWARD_PENDING', 'COMPLETED', 'ERROR', 'ERROR_SUBMIT'].map((s) => [s, s])
));
export const canPlay = (phase) => phase === GAME_STATE.READY || phase === GAME_STATE.PLAYING;
export const deriveState = (phase, paused, pulse) => (paused ? GAME_STATE.PAUSED : phase === GAME_STATE.PLAYING && pulse ? pulse : phase);
