import { get, post, setToken } from './api';

export async function register(name, email, password) {
  const d = await post('/auth/register', { name, email, password });
  setToken(d.token);
  return d.user;
}
export async function login(email, password) {
  const d = await post('/auth/login', { email, password });
  setToken(d.token);
  return d.user;
}
export const me = () => get('/auth/me').then((d) => d.user);
export async function logout() {
  try {
    await post('/auth/logout');
  } finally {
    setToken(null);
  }
}
