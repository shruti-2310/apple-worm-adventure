import { get, post } from './api';

export const getMissions = () => get('/missions');
export const claimMission = (id) => post(`/missions/${id}/claim`);
export const getSpin = () => get('/spin');
export const playSpin = () => post('/spin/play');
