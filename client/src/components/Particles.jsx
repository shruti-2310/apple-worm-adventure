import { forwardRef, useImperativeHandle, useState } from 'react';

const PALETTES = {
  apple: ['#E5483B', '#FF8A7A', '#6DB33F'],
  golden: ['#F6B72D', '#FFE08A', '#FFFFFF'],
  portal: ['#7B5CD6', '#B7A4F5', '#EDE7FF'],
  coin: ['#F6B72D', '#FFE08A'],
  revive: ['#7BC043', '#CFF5A5', '#FFFFFF'],
  confetti: ['#E5483B', '#F6B72D', '#7BC043', '#7B5CD6', '#4FB3E8'],
  achievement: ['#F6B72D', '#FF9F43', '#FFFFFF'],
};
let uid = 0;

// Lightweight DOM particles (CSS-animated, no canvas loop): cheap on mobile. Count is capped.
export const ParticleLayer = forwardRef(function ParticleLayer({ fixed = false }, ref) {
  const [items, setItems] = useState([]);
  useImperativeHandle(ref, () => ({
    // x/y are percentages of the layer
    burst(x, y, kind = 'apple', count = 10) {
      const palette = PALETTES[kind] || PALETTES.apple;
      const n = Math.min(count, 24);
      const batch = Array.from({ length: n }, () => {
        const a = Math.random() * Math.PI * 2;
        const d = 24 + Math.random() * (kind === 'confetti' ? 140 : 46);
        return {
          id: ++uid, x, y, dx: Math.cos(a) * d, dy: Math.sin(a) * d - (kind === 'confetti' ? 40 : 0),
          color: palette[Math.floor(Math.random() * palette.length)], size: 5 + Math.random() * 5, kind,
        };
      });
      setItems((l) => [...l, ...batch]);
      setTimeout(() => setItems((l) => l.filter((p) => !batch.includes(p))), 950);
    },
  }));
  return (
    <div className={`particles ${fixed ? 'fixed' : ''}`} aria-hidden="true">
      {items.map((p) => (
        <span key={p.id} className={`particle p-${p.kind}`} style={{ left: `${p.x}%`, top: `${p.y}%`, '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, background: p.color, width: p.size, height: p.size }} />
      ))}
    </div>
  );
});
