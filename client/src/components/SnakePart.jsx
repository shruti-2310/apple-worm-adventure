import { useId } from 'react';
import { HEAD, SnakeDefs, SnakeHead } from './SnakeParts';

/** The snake's head on the game board, drawn with the same art as the Wardrobe. */
export default function SnakePart({ spec, left, hat, accessory, dead }) {
  const id = `s${useId().replace(/:/g, '')}`;
  // 160x160 window centred on the head, so the head circle is 3/4 of the box.
  return (
    <div className="snake-part head">
      <svg viewBox={`${HEAD[0] - 80} ${HEAD[1] - 80} 160 160`} style={left ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
        <SnakeDefs id={id} spec={spec} />
        <SnakeHead id={id} spec={spec} hat={hat} accessory={accessory} sad={dead} />
      </svg>
    </div>
  );
}
