// The open sky behind a level, filling the whole screen: sun or moon, drifting clouds and hills.
// Colours come from theme.css per world.
const CLOUD = 'M-40 8 Q-44-8-24-9 Q-20-28 2-24 Q20-32 26-12 Q46-10 42 8Z';

export default function BoardSky() {
  return (
    <div className="board-sky" aria-hidden="true">
      <i className="sky-sun" />
      {[[6, 16, 150, 0], [24, 38, 100, -9], [70, 30, 120, -17], [84, 56, 90, -5]].map(([x, y, w, delay]) => (
        <svg key={x} className="sky-cloud" viewBox="-46 -34 92 44" style={{ left: `${x}%`, top: `${y}%`, width: w, animationDelay: `${delay}s` }}><path d={CLOUD} /></svg>
      ))}
      <svg className="sky-hills" viewBox="0 0 800 200" preserveAspectRatio="none">
        <path className="sky-far" d="M0 90 Q150 -10 320 80 Q500 -30 800 70 V200 H0Z" />
        <path className="sky-near" d="M0 150 Q190 80 400 142 Q600 70 800 130 V200 H0Z" />
      </svg>
    </div>
  );
}
