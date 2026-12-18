import { get, post } from './api';

export const getCosmetics = () => get('/cosmetics');
export const buyCosmetic = (kind, itemId) => post('/cosmetics/buy', { kind, itemId });
export const equipCosmetic = (kind, itemId) => post('/cosmetics/equip', { kind, itemId });
