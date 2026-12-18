import { useEffect, useState } from 'react';
import { post } from '../services/api';

// Logs an ad OPPORTUNITY on the server when an offer is shown, and returns whether it is eligible
// (caps, cooldown, per-level limits) so the UI never shows an active button the user can't use.
export function useOffer(placement, sessionId, active = true, deps = []) {
  const [offer, setOffer] = useState({ loading: true, state: null, reason: '', availableAt: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (offer.state !== 'COOLDOWN' || !offer.availableAt) return undefined;
    const t = setTimeout(() => setTick((n) => n + 1), Math.max(0, new Date(offer.availableAt) - Date.now()) + 300);
    return () => clearTimeout(t);
  }, [offer.state, offer.availableAt]);
  useEffect(() => {
    if (!active || !sessionId) return;
    let live = true;
    setOffer((o) => ({ ...o, loading: true }));
    post('/rewards/ad/opportunity', { placement, sessionId })
      .then((d) => live && setOffer({ loading: false, ...d.eligibility }))
      .catch((e) => live && setOffer({ loading: false, state: 'DISABLED', reason: e.message }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placement, sessionId, active, tick, ...deps]);
  return offer;
}
