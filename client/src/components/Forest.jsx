// Full-screen illustrated forest. Colours come from CSS variables, so each background/world re-tints it.
const tree = (x, y, s, dark) => (
  <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-9 90 Q-4 30 -6 0 H8 Q4 40 12 90Z" fill="#6b4a24" />
    <g style={{ fill: dark ? 'var(--f-dark)' : 'var(--f-tree)' }}><circle cy="-22" r="50" /><circle cx="-38" cy="2" r="34" /><circle cx="40" r="36" /></g>
    <g style={{ fill: dark ? 'var(--f-dark2)' : 'var(--f-tree2)' }}><circle cx="-12" cy="-40" r="28" /><circle cx="26" cy="-14" r="20" /></g>
  </g>
);

export function ForestArt() {
  return (
    <svg className="forest-svg" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="1000" height="700" style={{ fill: 'var(--f-sky)' }} />
      <rect width="1000" height="260" y="180" style={{ fill: 'var(--f-haze)' }} opacity=".55" />
      <g fill="#fff" opacity=".75"><ellipse cx="260" cy="120" rx="80" ry="26" /><ellipse cx="300" cy="100" rx="46" ry="30" /><ellipse cx="720" cy="170" rx="90" ry="24" /><ellipse cx="750" cy="150" rx="46" ry="28" /></g>
      <path d="M0 380 Q180 260 360 360 T720 330 T1000 350 V700 H0Z" style={{ fill: 'var(--f-hill1)' }} />
      {[90, 230, 400, 610, 780, 930].map((x, i) => tree(x, 370 - (i % 2) * 30, 0.8))}
      <path d="M0 470 Q220 390 480 460 T1000 430 V700 H0Z" style={{ fill: 'var(--f-hill2)' }} />
      <path d="M0 580 Q250 520 520 590 T1000 560 V700 H0Z" style={{ fill: 'var(--f-hill3)' }} />
      {tree(10, 300, 2.1, true)}{tree(990, 310, 2.1, true)}
      <g style={{ fill: 'var(--f-grass)' }}>{[60, 150, 880, 950, 330, 690].map((x, i) => <path key={x} d={`M${x} ${660 + (i % 3) * 10}q-30-30-38-6 16 18 38 6q-6-44 18-44 16 22-18 44q28-32 44-10-14 20-44 10Z`} />)}</g>
    </svg>
  );
}

export default function Forest({ world = 0, dim = 0.45 }) {
  return (
    <div className="forest" data-world={world} aria-hidden="true">
      <ForestArt />
      <i style={{ opacity: dim }} />
    </div>
  );
}
