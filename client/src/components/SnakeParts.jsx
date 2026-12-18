import { HatShape } from './Hats';
import AccessoryShape from './Accessories';

// The snake's art pieces, shared by the Wardrobe mascot and the game board so both look the same.
export const snakeTone = (spec, l) => `hsl(${spec.h0} ${spec.s}% ${Math.max(8, Math.min(86, l))}%)`;
const darkOf = (spec) => snakeTone(spec, spec.l - (spec.l < 30 ? 14 : 22));
export const HEAD = [184, 98, 60];

export function SnakeDefs({ id, spec }) {
  return (
    <defs>
      <radialGradient id={id} cx="36%" cy="28%" r="78%"><stop offset="0" stopColor={snakeTone(spec, spec.l + 18)} /><stop offset=".6" stopColor={snakeTone(spec, spec.l)} /><stop offset="1" stopColor={snakeTone(spec, spec.l - 12)} /></radialGradient>
    </defs>
  );
}

export function SnakeBall({ id, spec, x, y, r, i = 0, head = false }) {
  const clip = `${id}c${head ? 'h' : `${i}-${x}`}`;
  const striped = spec.pattern === 'stripe';
  return (
    <g>
      <clipPath id={clip}><circle cx={x} cy={y} r={r} /></clipPath>
      <circle cx={x} cy={y} r={r} fill={`url(#${id})`} />
      <g clipPath={`url(#${clip})`}>
        {striped && !head && i % 2 === 1 && <circle cx={x} cy={y} r={r} fill={spec.accent} />}
        {striped && <path d={head ? `M${x - r} ${y - r * 0.5} Q${x - r * 0.2} ${y} ${x - r * 0.45} ${y + r}` : `M${x - r * 0.1} ${y - r} q${r * 0.4} ${r} 0 ${r * 2}`} stroke={i % 2 === 1 ? snakeTone(spec, spec.l) : spec.accent} strokeWidth={r * 0.34} fill="none" />}
        {spec.pattern === 'bands' && <path d={`M${x - r * 0.55} ${y - r} q${r * 0.5} ${r} 0 ${r * 2} M${x + r * 0.15} ${y - r} q${r * 0.4} ${r} ${-r * 0.1} ${r * 2}`} stroke={spec.accent} strokeWidth={r * 0.22} fill="none" opacity={head ? 0.45 : 0.9} />}
        {spec.pattern === 'spots' && [[-0.45, -0.35, 0.2], [0.35, 0.3, 0.16], [-0.15, 0.55, 0.13], [0.05, -0.72, 0.12]].map(([dx, dy, s]) => <ellipse key={dy} cx={x + dx * r} cy={y + dy * r} rx={s * r * 1.2} ry={s * r} fill={spec.accent} opacity=".85" />)}
        {spec.pattern === 'spikes' && <><circle cx={x - r * 0.3} cy={y + r * 0.1} r={r * 0.12} fill={spec.accent} /><circle cx={x + r * 0.1} cy={y + r * 0.45} r={r * 0.09} fill={spec.accent} /></>}
        <path d={`M${x - r} ${y + r * 0.35} Q${x} ${y + r * 1.25} ${x + r} ${y + r * 0.35} V${y + r} H${x - r}Z`} fill="#000" opacity=".16" />
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke={darkOf(spec)} strokeWidth={r * 0.06} />
      <ellipse cx={x - r * 0.3} cy={y - r * 0.55} rx={r * 0.32} ry={r * 0.16} fill="#fff" opacity=".45" />
    </g>
  );
}

export function Spike({ spec, x, y, a = 0, s = 1 }) {
  return <path d="M-11 4 L0-20 L11 4Z" transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} fill={spec.accent} stroke="#7a1410" strokeWidth="2" strokeLinejoin="round" />;
}

/** The head with face, extras and hat. Drawn around HEAD (184, 98), radius 60, facing right. */
export function SnakeHead({ id, spec, hat = 'none', accessory = 'none', sad = false }) {
  const dark = darkOf(spec);
  const eye = (x, y, rx, ry) => (
    <g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" stroke={dark} strokeWidth="2.5" />
      <ellipse cx={x + 4} cy={y + 3} rx={rx * 0.62} ry={ry * 0.66} fill="#24130a" />
      <circle cx={x + 8} cy={y - 4} r={rx * 0.24} fill="#fff" /><circle cx={x + 1} cy={y + 9} r={rx * 0.11} fill="#fff" />
    </g>
  );
  return (
    <g>
      {spec.pattern === 'spikes' && [[132, 66, -62], [152, 45, -34], [182, 37, -4], [214, 46, 30]].map(([x, y, a]) => <Spike key={x} spec={spec} x={x} y={y} a={a} />)}
      {spec.tuft && <path d="M150 50 q-4-24 14-20 q2-22 20-8 q14-16 22 6 q18-4 10 22Z" fill={snakeTone(spec, spec.l)} stroke={dark} strokeWidth="3" strokeLinejoin="round" />}
      {!spec.tuft && spec.pattern !== 'spikes' && <path d="M160 46 q6-16 18-9 M186 39 q8-12 18-3" stroke={dark} strokeWidth="5" fill="none" strokeLinecap="round" />}
      <SnakeBall id={id} spec={spec} x={HEAD[0]} y={HEAD[1]} r={HEAD[2]} head />
      {spec.pattern === 'stripe' && <ellipse cx="200" cy="112" rx="40" ry="36" fill="#ffe3c2" />}
      {eye(182, 88, 18, 22)}{eye(222, 88, 16, 21)}
      {!sad && (
        <g className="lids">
          <ellipse cx="182" cy="88" rx="19.5" ry="23.5" fill={snakeTone(spec, spec.l)} /><ellipse cx="222" cy="88" rx="17.5" ry="22.5" fill={snakeTone(spec, spec.l)} />
          <path d="M167 90 q15 12 30 0 M209 90 q13 11 26 0" stroke={spec.l < 30 ? '#f4f4f8' : '#24130a'} strokeWidth="5" fill="none" strokeLinecap="round" />
        </g>
      )}
      <path d={sad ? 'M166 66 l28 -9 M210 56 l24 10' : 'M170 60 q12-8 24-1 M212 58 q10-6 20 2'} stroke={dark} strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="160" cy="118" rx="10" ry="6" fill="#ff7a7a" opacity=".55" /><ellipse cx="234" cy="116" rx="8" ry="5" fill="#ff7a7a" opacity=".55" />
      {sad ? <path d="M188 134 Q204 120 220 134" stroke="#2a150c" strokeWidth="4.5" fill="none" strokeLinecap="round" /> : (
        <><path d="M186 119 Q204 146 224 117 Q205 126 186 119Z" fill="#7a1f1f" stroke="#2a150c" strokeWidth="3" strokeLinejoin="round" /><path d="M196 132 Q206 126 216 130 Q207 140 196 132Z" fill="#ff6f6f" /></>
      )}
      <AccessoryShape id={accessory} />
      <g transform="translate(184 44) scale(1.4)"><HatShape id={hat} /></g>
    </g>
  );
}
