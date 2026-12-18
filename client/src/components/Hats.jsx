import { skinSpec, segmentColor } from '../economy/cosmetics';

// Hats are drawn around (0,0) = the top centre of the worm's head, growing upwards (negative y).
export function HatShape({ id }) {
  switch (id) {
    case 'cap':
      return (
        <g>
          <path d="M-26 3 Q-26 -27 0 -27 Q26 -27 26 3Z" fill="#e0362c" stroke="#9c2119" strokeWidth="2" />
          <path d="M-5 3 H38 Q42 -1 35 -4 H-5Z" fill="#c42a21" stroke="#9c2119" strokeWidth="2" />
          <circle cx="0" cy="-27" r="3.4" fill="#ff7a6e" /><path d="M-14 -8 Q0 -17 14 -8" stroke="#ff8f84" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'bow':
      return (
        <g transform="translate(10 -2)">
          <path d="M0 0 L-17 -13 V13Z M0 0 L17 -13 V13Z" fill="#ff5fa2" stroke="#c23b78" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="0" cy="0" r="5.5" fill="#ff86bb" stroke="#c23b78" strokeWidth="2" />
        </g>
      );
    case 'flower':
      return (
        <g transform="translate(12 -4)">
          {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 9} cy={Math.sin((a * Math.PI) / 180) * 9} r="6.4" fill="#ff8fc1" stroke="#d6538e" strokeWidth="1.4" />)}
          <circle cx="0" cy="0" r="5" fill="#ffd23f" stroke="#c99a00" strokeWidth="1.4" />
        </g>
      );
    case 'wizard':
      return (
        <g>
          <path d="M-22 3 L-2 -52 L24 3Z" fill="#6b3fc7" stroke="#43238c" strokeWidth="2" strokeLinejoin="round" />
          <ellipse cx="0" cy="3" rx="31" ry="6" fill="#7d51de" stroke="#43238c" strokeWidth="2" />
          <path d="M-18 -8 H18" stroke="#ffd23f" strokeWidth="5" />
          <path d="M0 -34 l2.4 5 5.4.8 -3.9 3.8 .9 5.4 -4.8 -2.6 -4.8 2.6 .9 -5.4 -3.9 -3.8 5.4 -.8z" fill="#ffd23f" />
        </g>
      );
    case 'party':
      return (
        <g>
          <path d="M-17 3 L0 -44 L17 3Z" fill="#ff8a3d" stroke="#c4561a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M-12 -9 L12 -9 M-7 -23 L7 -23" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <circle cx="0" cy="-46" r="6" fill="#ffd23f" stroke="#c99a00" strokeWidth="1.6" />
        </g>
      );
    case 'crown':
      return (
        <g>
          <path d="M-24 3 V-20 L-12 -9 L0 -26 L12 -9 L24 -20 V3Z" fill="#ffc928" stroke="#b87a00" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="-24" cy="-21" r="3.2" fill="#ff5a5a" /><circle cx="0" cy="-27" r="3.4" fill="#5ab0ff" /><circle cx="24" cy="-21" r="3.2" fill="#ff5a5a" />
          <path d="M-20 -3 H20" stroke="#fff3b0" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}

/** A hat as a stand-alone element (used on the in-game worm head). */
export function HatSvg({ id }) {
  return <svg viewBox="-42 -60 84 68" style={{ display: 'block', width: '100%', height: 'auto', overflow: 'visible' }}><HatShape id={id} /></svg>;
}

/** Small preview card art: a round head wearing the hat. */
export function HatPreview({ id, skin }) {
  const spec = skinSpec(skin);
  return (
    <svg viewBox="-46 -64 92 108" className="hat-prev" aria-hidden="true">
      <circle cx="0" cy="14" r="30" fill={segmentColor(spec, 0, 4, true)} stroke="rgba(0,0,0,.2)" strokeWidth="2" />
      <ellipse cx="-11" cy="10" rx="7.5" ry="9" fill="#fff" /><ellipse cx="11" cy="10" rx="7.5" ry="9" fill="#fff" />
      <circle cx="-10" cy="11" r="4" fill="#3a2a1a" /><circle cx="12" cy="11" r="4" fill="#3a2a1a" />
      <path d="M-9 25 Q0 33 9 25" stroke="#3a2a1a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <g transform="translate(0 -14)"><HatShape id={id} /></g>
    </svg>
  );
}
