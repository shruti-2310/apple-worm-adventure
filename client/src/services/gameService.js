import { get, post } from './api';

export const startSession = (levelId, daily = false, custom = null) => post('/games/start', { levelId, daily, custom });
export const getCustomLevels = () => get('/levels/custom');
export const getCustomLevel = (id) => get(`/levels/custom/${id}`);
export const getEvent = () => get('/events');
export const getChallenge = () => get('/games/challenge');
export const buyBooster = (sessionId) => post(`/games/${sessionId}/booster`);
export const getFriends = () => get('/friends');
export const addFriend = (code) => post('/friends', { code });
export const reportFail = (sessionId, moves) => post(`/games/${sessionId}/fail`, { moves });
export const completeLevel = (sessionId, moves) => post(`/games/${sessionId}/complete`, { moves });
export const requestHint = (sessionId, moves, method) => post(`/games/${sessionId}/hint`, { moves, method });
export const buyUndo = (sessionId) => post(`/games/${sessionId}/undo`);
export const getProgress = () => get('/games/progress');
export const getHistory = () => get('/games/history');
export const getLeaderboard = (period) => get(`/leaderboard?period=${period}`);
export const getAchievements = () => get('/achievements');
export const getMeta = () => get('/meta');
