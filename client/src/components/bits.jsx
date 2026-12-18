import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

export function Stars({ count, size = 40, animate = false }) {
  return (
    <div className="stars" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={`star ${n <= count ? 'on' : ''} ${animate && n <= count ? 'pop' : ''}`} style={animate ? { animationDelay: `${n * 0.35}s` } : undefined}>
          <Icon name="star" size={size} fill={n <= count ? 'currentColor' : 'none'} stroke={1.8} />
        </span>
      ))}
    </div>
  );
}

export function CountUp({ value, from = 0, ms = 900, format = (n) => n.toLocaleString() }) {
  const [v, setV] = useState(from);
  const raf = useRef();
  useEffect(() => {
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(from + (value - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, from, ms]);
  return <>{format(v)}</>;
}

export function Modal({ children, onClose, tone = '', wide = false, label }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal ${tone} ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export const Spinner = () => <span className="spinner" aria-label="Loading" />;

export function RewardButton({ state, children, onClick, busy, cooldown }) {
  const live = state === 'AVAILABLE';
  const label = { COOLDOWN: cooldown ? `Try again in ${cooldown}` : 'Cooldown', LIMIT_REACHED: 'Limit reached', DISABLED: 'Ad unavailable', COMPLETED: 'Completed', NOT_APPLICABLE: 'In-game only' }[state];
  if (!live) return <button className="btn btn-ghost btn-block" disabled>{label}</button>;
  return (
    <button className="btn btn-ad btn-block" onClick={onClick} disabled={busy}>
      <Icon name="tv" size={18} /> {busy ? 'Starting…' : children}
    </button>
  );
}

export function useCountdown(until) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [until]);
  if (!until) return null;
  const s = Math.max(0, Math.ceil((new Date(until).getTime() - now) / 1000));
  return s > 0 ? `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : null;
}
