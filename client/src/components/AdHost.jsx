import { useEffect, useRef, useState } from 'react';
import { registerAdHost } from '../services/ads/adService';
import { GAME_NAME, storageKey } from '../config/gameConfig';
import { useEconomy } from '../context/EconomyContext';
import { PLACEMENT_INFO } from '../economy/rewardTypes';
import Icon from './Icon';

export const SIM_FAIL_KEY = storageKey('simulateAdFailure');

// Renders the mock ad player. A real network would show its own full-screen ad instead.
export default function AdHost() {
  const [job, setJob] = useState(null);
  const [left, setLeft] = useState(0);
  const resolver = useRef(null);
  const { config } = useEconomy();
  const total = config?.mockAdSeconds ?? 5;

  useEffect(
    () =>
      registerAdHost(
        (info) =>
          new Promise((resolve) => {
            let simulate = false;
            try {
              simulate = localStorage.getItem(SIM_FAIL_KEY) === '1';
            } catch {
              /* ignore */
            }
            if (simulate) return setTimeout(() => resolve({ status: 'failed' }), 600);
            resolver.current = resolve;
            setLeft(total + 1); // small buffer so the server-side minimum is always satisfied
            setJob(info);
          })
      ),
    [total]
  );

  useEffect(() => {
    if (!job || left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [job, left]);

  if (!job) return null;
  const done = left <= 0;
  const finish = (status) => {
    resolver.current?.({ status });
    resolver.current = null;
    setJob(null);
  };
  const pct = Math.min(100, ((total + 1 - left) / (total + 1)) * 100);
  return (
    <div className="ad-overlay" role="dialog" aria-modal="true" aria-label="Rewarded ad">
      <div className="ad-card">
        <div className="ad-top">
          <span className="ad-tag">Ad · {job.provider || 'mock'} provider</span>
          <button className="ad-close" onClick={() => finish('closed')} aria-label="Close ad (no reward)"><Icon name="x" size={18} /></button>
        </div>
        <div className="ad-body">
          <div className="ad-art" aria-hidden="true">
            <div className="ad-worm"><i /><i /><i /><b /></div>
          </div>
          <h3>Thanks for supporting {GAME_NAME}!</h3>
          <p>Watching this short ad unlocks: <strong>{PLACEMENT_INFO[job.placement]?.title}</strong></p>
          <div className="ad-bar"><div style={{ width: pct + '%' }} /></div>
          {done ? (
            <button className="btn btn-primary btn-lg" onClick={() => finish('completed')}>Claim reward</button>
          ) : (
            <p className="ad-count">Reward in {left}s · closing early gives no reward</p>
          )}
        </div>
      </div>
    </div>
  );
}
