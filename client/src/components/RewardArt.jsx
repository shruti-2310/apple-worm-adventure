// Small original illustrations for the Rewards and Ranks screens: chests, coins, apples, worm faces and the wheel.

export function Coin({ size = 18 }) {
  return (
    <svg className="coin-svg" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#ffd45a" stroke="#a8700a" strokeWidth="2" />
      <circle cx="12" cy="12" r="7" fill="none" stroke="#e0a010" strokeWidth="1.6" />
      <path d="M12 7v10M9.4 9.4h4a1.6 1.6 0 010 3.2h-3a1.6 1.6 0 000 3.2h4" stroke="#a8700a" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

/** state: done (open, coins) | now (glowing) | next | gift (golden mega chest) */
export function Chest({ state }) {
  const open = state === 'done';
  const gift = state === 'gift';
  const body = gift ? ['#f2c13a', '#a8700a'] : ['#b8793a', '#6e4018'];
  const band = '#ffd45a';
  return (
    <svg viewBox="0 0 120 110" className="chest" aria-hidden="true">
      {state === 'now' && (
        <g>
          <circle cx="60" cy="55" r="52" fill="#fff3a8" opacity=".35" />
          {[0, 45, 90, 135].map((a) => <rect key={a} x="57" y="-8" width="6" height="126" fill="#fff3a8" opacity=".3" transform={`rotate(${a} 60 55)`} />)}
        </g>
      )}
      {open && (
        <g>
          <ellipse cx="60" cy="48" rx="34" ry="14" fill="#fff3a8" opacity=".8" />
          <circle cx="46" cy="40" r="9" fill={band} stroke="#a8700a" strokeWidth="2" />
          <circle cx="64" cy="36" r="9" fill={band} stroke="#a8700a" strokeWidth="2" />
          <circle cx="76" cy="44" r="8" fill={band} stroke="#a8700a" strokeWidth="2" />
        </g>
      )}
      <rect x="16" y="56" width="88" height="42" rx="6" fill={body[0]} stroke={body[1]} strokeWidth="4" />
      <rect x="16" y="70" width="88" height="6" fill={band} opacity=".9" />
      {open ? (
        <path d="M14 54L22 24Q60 4 98 24L106 54Z" fill={body[0]} stroke={body[1]} strokeWidth="4" transform="rotate(-18 14 56)" opacity=".95" />
      ) : (
        <g>
          <path d="M14 58Q14 26 60 26Q106 26 106 58Z" fill={body[0]} stroke={body[1]} strokeWidth="4" />
          <path d="M14 52H106" stroke={band} strokeWidth="6" opacity=".9" />
          <path d="M40 26V58M80 26V58" stroke={band} strokeWidth="5" opacity=".9" />
        </g>
      )}
      <rect x="50" y="60" width="20" height="20" rx="4" fill={band} stroke={body[1]} strokeWidth="3" />
      <circle cx="60" cy="70" r="3.5" fill={body[1]} />
      {open && (
        <g>
          <circle cx="96" cy="30" r="14" fill="#5cc02c" stroke="#fff" strokeWidth="3" />
          <path d="M89 30l5 5 9-10" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

export function Apples({ filled, total }) {
  return (
    <span className="apples" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} width="18" height="18" viewBox="0 0 24 24" className={i < filled ? '' : 'off'}>
          <path d="M12 6c2-4 6-3 6-3-1 3-3 4-6 3z" fill="#4f9c48" />
          <circle cx="12" cy="15" r="8.5" fill="#e8402f" />
          <ellipse cx="9" cy="12" rx="2" ry="3" fill="#fff" opacity=".4" />
        </svg>
      ))}
    </span>
  );
}

/** Progress bar where a little worm crawls along as the fill. */
export function WormBar({ pct }) {
  return (
    <div className="wb" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin="0" aria-valuemax="100">
      <div className="wbf" style={{ width: `${Math.max(pct, 8)}%` }}><i className="wh"><u /><u /></i></div>
    </div>
  );
}

const PALETTE = [['#ffb347', '#c4761a'], ['#5ac8a8', '#2a8a6c'], ['#ffd23f', '#c4a010'], ['#ff8fc1', '#c0407a'], ['#6fa8ff', '#2f5fb5'], ['#c78bff', '#7a49c8'], ['#7fd13a', '#2e7d1a'], ['#ff8fa0', '#c0405a']];
export const colorsFor = (name = '') => PALETTE[Math.abs([...String(name)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % PALETTE.length];

const HATS = {
  crown: <path d="M30 14l5 10 7-12 7 12 5-10 4 20H26z" fill="#ffd45a" stroke="#a8700a" strokeWidth="2" />,
  cap: <g><path d="M28 30q4-22 28-20 8 4 6 20z" fill="#ff6a5a" stroke="#a83a2a" strokeWidth="2" /><path d="M56 28h14" stroke="#a83a2a" strokeWidth="4" strokeLinecap="round" /></g>,
  top: <g><rect x="30" y="4" width="26" height="26" rx="3" fill="#2b1d3a" /><rect x="24" y="28" width="38" height="6" rx="3" fill="#2b1d3a" /><rect x="30" y="22" width="26" height="5" fill="#ff6a5a" /></g>,
};

/** A friendly worm drawn from a name, so every player gets their own colour. hat: crown | cap | top */
export function WormFace({ name, hat, size = 80, colors, clip = false }) {
  const [c1, c2] = colors || colorsFor(name);
  return (
    <svg width={size} height={size} viewBox="0 0 90 100" style={{ overflow: clip ? 'hidden' : 'visible' }} aria-hidden="true">
      <circle cx="64" cy="84" r="11" fill={c2} /><circle cx="48" cy="88" r="12" fill={c1} /><circle cx="30" cy="84" r="11" fill={c2} /><circle cx="22" cy="68" r="10" fill={c1} />
      <circle cx="40" cy="48" r="26" fill={c1} stroke={c2} strokeWidth="3" />
      <ellipse cx="33" cy="44" rx="7" ry="9" fill="#fff" /><ellipse cx="51" cy="44" rx="7" ry="9" fill="#fff" />
      <circle cx="35" cy="46" r="3.6" fill="#222" /><circle cx="53" cy="46" r="3.6" fill="#222" />
      <circle cx="36" cy="44.5" r="1.2" fill="#fff" /><circle cx="54" cy="44.5" r="1.2" fill="#fff" />
      <path d="M33 58q8 8 16 0" stroke="#222" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="26" cy="56" r="4" fill="#ff8fa0" opacity=".6" /><circle cx="58" cy="56" r="4" fill="#ff8fa0" opacity=".6" />
      {HATS[hat]}
    </svg>
  );
}

const LABEL_COLORS = ['#ff7a59', '#ffd23f', '#5ac8a8', '#6fa8ff', '#c78bff', '#ff8fc1', '#9bd34a', '#ffb347'];
const pt = (deg, r) => [150 + r * Math.sin((deg * Math.PI) / 180), 150 - r * Math.cos((deg * Math.PI) / 180)];

/** Wooden-rimmed prize wheel. Rotate the element from outside; the pointer is drawn separately. */
export function WheelArt({ segments, rot = 0 }) {
  const n = segments.length;
  const a = 360 / n;
  return (
    <svg viewBox="0 0 300 300" className="wheel" style={{ transform: `rotate(${rot}deg)` }} aria-hidden="true">
      <defs>
        <radialGradient id="wshine" cx=".3" cy=".2" r="1"><stop offset="0" stopColor="#fff" stopOpacity=".45" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="150" cy="150" r="148" fill="#4d2a12" />
      <circle cx="150" cy="150" r="142" fill="#c88a4e" stroke="#7d4821" strokeWidth="4" />
      <circle cx="150" cy="150" r="126" fill="#4d2a12" />
      {segments.map((s, i) => {
        const [x1, y1] = pt(i * a, 118); const [x2, y2] = pt((i + 1) * a, 118);
        const [tx, ty] = pt(i * a + a / 2, 84);
        const d = `M150 150L${x1} ${y1}A118 118 0 0 1 ${x2} ${y2}Z`;
        return (
          <g key={i}>
            <path d={d} fill={LABEL_COLORS[i % 8]} stroke="#fff" strokeWidth="2.5" />
            <path d={d} fill="url(#wshine)" />
            <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" fontSize="22" fontWeight="900" fill="#2b1d0a" stroke="#fff" strokeWidth="3" paintOrder="stroke" transform={`rotate(${i * a + a / 2} ${tx} ${ty})`}>{s.coins ?? s}</text>
          </g>
        );
      })}
      {Array.from({ length: 20 }, (_, i) => { const [x, y] = pt(i * 18, 136); return <circle key={i} cx={x} cy={y} r="5.5" fill={i % 2 ? '#fff6b0' : '#ffd45a'} stroke="#a8700a" strokeWidth="1.5" />; })}
      <circle cx="150" cy="150" r="26" fill="#e8402f" stroke="#fff" strokeWidth="5" />
      <circle cx="150" cy="150" r="15" fill="#fff" opacity=".35" />
    </svg>
  );
}
