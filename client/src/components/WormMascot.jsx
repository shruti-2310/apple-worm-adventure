import { useId } from 'react';
import { skinSpec } from '../economy/cosmetics';
import { SnakeDefs, SnakeHead } from './SnakeParts';
import SnakeTube from './SnakeTube';

// Same shape as on the game board: tail on the left, neck curving up into a big head facing right.
const BODY = [[34, 166], [80, 166], [128, 165], [162, 155], [176, 128], [182, 108]];

/** The big snake (original art). Follows the equipped skin and hat. */
export default function WormMascot({ skin = 'minty', hat = 'none', accessory = 'none', sad = false, className = '' }) {
  const spec = skinSpec(skin);
  const id = `w${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 260 212" className={`mascot ${className}`} aria-hidden="true">
      <SnakeDefs id={id} spec={spec} />
      <ellipse cx="126" cy="197" rx="112" ry="10" fill="#000" opacity=".18" />
      <SnakeTube spec={spec} points={BODY} unit={88} />
      <g className="mascot-head"><SnakeHead id={id} spec={spec} hat={hat} accessory={accessory} sad={sad} /></g>
    </svg>
  );
}
