import { snakeTone } from './SnakeParts';

// The "Happy Feet" body: one joined shape along the path, little feet underneath, skin pattern on top.
// `points` run from tail to neck; `unit` is the size of one body segment in the SVG's coordinates.
function walk(points, unit) {
  const lens = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const at = (s) => {
    let left = s;
    let i = 0;
    while (i < lens.length - 1 && left > lens[i]) left -= lens[i++];
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1] || points[i];
    const k = lens[i] ? Math.min(1, left / lens[i]) : 0;
    const t = s / total;
    return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, t, dx: bx - ax, dy: by - ay, r: unit * (0.25 + 0.11 * t) };
  };
  const every = (gap, from = 0, to = total) => {
    const out = [];
    for (let s = from; s <= to + 1e-6; s += gap) out.push(at(s));
    return out;
  };
  return { total, every, at };
}

const move = (x, y) => ({ cx: `${x}px`, cy: `${y}px` });

export default function SnakeTube({ spec, points, unit, gulp = null }) {
  const { total, every, at } = walk(points, unit);
  const dark = snakeTone(spec, spec.l - (spec.l < 30 ? 14 : 22));
  const base = snakeTone(spec, spec.l);
  const light = snakeTone(spec, spec.l + 24);
  const flesh = every(unit * 0.1);
  if (flesh[flesh.length - 1].t < 0.999) flesh.push(...every(1, total));
  // The side of the body that faces the ground (or the right side when climbing).
  const under = ({ dx, dy }) => {
    const n = Math.hypot(dx, dy) || 1;
    let nx = -dy / n;
    let ny = dx / n;
    if (ny < -0.1 || (Math.abs(ny) <= 0.1 && nx < 0)) { nx = -nx; ny = -ny; }
    return [nx, ny];
  };
  const marks = every(unit * 0.46, unit * 0.18, total - unit * 0.2);
  const across = (q) => (Math.atan2(q.dy, q.dx) * 180) / Math.PI;
  return (
    <g>
      {every(unit * 0.34, unit * 0.06, total - unit * 0.12).map((q, i) => {
        const [nx, ny] = under(q);
        return <circle key={i} style={move(q.x + nx * (q.r + unit * 0.05), q.y + ny * (q.r + unit * 0.05))} r={unit * 0.095} fill={dark} />;
      })}
      {spec.pattern === 'spikes' && marks.map((q, i) => {
        const [nx, ny] = under(q);
        const tip = q.r + unit * 0.24;
        const w = unit * 0.16;
        return <path key={i} d={`M${q.x - nx * q.r * 0.8 - ny * w} ${q.y - ny * q.r * 0.8 + nx * w} L${q.x - nx * tip} ${q.y - ny * tip} L${q.x - nx * q.r * 0.8 + ny * w} ${q.y - ny * q.r * 0.8 - nx * w}Z`} fill={spec.accent} stroke="#7a1410" strokeWidth={unit * 0.025} />;
      })}
      {flesh.map((q, i) => <circle key={i} style={move(q.x, q.y)} r={q.r + unit * 0.045} fill={dark} />)}
      {flesh.map((q, i) => <circle key={i} style={move(q.x, q.y)} r={q.r} fill={base} />)}
      {gulp != null && (() => {
        const q = at(total * (1 - gulp));
        return <circle cx={q.x} cy={q.y} r={q.r * 1.38} fill={base} stroke={dark} strokeWidth={unit * 0.045} />;
      })()}
      {(spec.pattern === 'stripe' || spec.pattern === 'bands') && marks.map((q, i) => (
        <rect key={i} x={q.x - unit * 0.09} y={q.y - q.r} width={unit * (spec.pattern === 'stripe' ? 0.2 : 0.15)} height={q.r * 2} rx={unit * 0.06} fill={spec.accent} transform={`rotate(${across(q)} ${q.x} ${q.y})`} />
      ))}
      {(!spec.pattern || spec.pattern === 'spots' || spec.pattern === 'spikes') && marks.map((q, i) => (
        <circle key={i} style={move(q.x, q.y)} r={unit * (spec.pattern === 'spikes' ? 0.055 : 0.09)} fill={spec.accent || light} />
      ))}
      {/* group opacity, so overlapping dots read as one soft shine line */}
      <g opacity=".22">{every(unit * 0.1, 0, total).map((q, i) => {
        const [nx, ny] = under(q);
        return <circle key={i} style={move(q.x - nx * q.r * 0.5, q.y - ny * q.r * 0.5)} r={unit * 0.055} fill="#fff" />;
      })}</g>
    </g>
  );
}
