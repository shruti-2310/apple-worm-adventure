import SnakeTube from './SnakeTube';

// The snake's body on the game board (board units: 1 = one tile). The head is drawn separately.
// A teleport leaves a gap in the body, so each connected stretch is drawn as its own tube.
export default function SnakeBody({ spec, cells, rows, cols, dead, gulp, origin }) {
  const runs = [[]];
  cells.forEach(([r, c], i) => {
    if (i && Math.abs(r - cells[i - 1][0]) + Math.abs(c - cells[i - 1][1]) > 1) runs.push([]);
    runs[runs.length - 1].push([c + 0.5, r + 0.5]);
  });
  return (
    <svg style={{ transformOrigin: origin }} className={`snake-body ${dead ? 'dead' : ''}`} viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" aria-hidden="true">
      {runs.map((run, i) => <SnakeTube key={i} spec={spec} points={[...run].reverse()} unit={1} gulp={i === 0 ? gulp : null} />)}
    </svg>
  );
}
