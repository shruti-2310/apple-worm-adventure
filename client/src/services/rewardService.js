import { get, post } from './api';

export { watchAdForReward, AdFlowError } from './ads/rewardedAdService';
export const getRewardCenter = () => get('/rewards/center');
export const getRewardHistory = () => get('/rewards/history');
export const getDaily = () => get('/rewards/daily');
export const claimDaily = () => post('/rewards/daily/claim');
export const getEconomyConfig = () => get('/economy/config');
