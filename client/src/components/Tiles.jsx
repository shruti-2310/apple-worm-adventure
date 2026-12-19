import { Portal } from './Art';
// Original vector art for every board object (no copied assets).
export const AppleArt = ({ type = 'a' }) => {
  const body = type === 'G' ? '#F6B72D' : type === 'M' ? '#8F5CE0' : type === 'B' ? '#E5483B' : '#E5483B';
  const hi = type === 'G' ? '#FFE08A' : '#fff';
  const big = type === 'B';
  return (
    <svg viewBox="0 0 40 40" className={`art apple apple-${type}`}>
      <ellipse cx="20" cy="36" rx="9" ry="2" fill="#000" opacity=".12" />
      <circle cx="20" cy="23" r={big ? 14 : 11.5} fill={body} />
      <path d="M20 12c0-4 2-6 5-6" stroke="#4A7A2C" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <ellipse cx="26" cy="9" rx="4" ry="2.2" fill="#6DB33F" transform="rotate(-20 26 9)" />
      <circle cx="15.5" cy="19" r="3" fill={hi} opacity=".55" />
      {type === 'M' && <text x="20" y="28" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" fontFamily="Fredoka,sans-serif">?</text>}
      {type === 'G' && <path d="M26 17l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#fff" opacity=".9" />}
    </svg>
  );
};
/** Time apple: a blue apple with a clock face (adds seconds on timed levels). */
export const ClockAppleArt = () => (
  <svg viewBox="0 0 40 40" className="art apple apple-Y">
    <ellipse cx="20" cy="36" rx="9" ry="2" fill="#000" opacity=".12" />
    <circle cx="20" cy="23" r="12" fill="#3FA9F5" />
    <path d="M20 11c0-4 2-6 5-6" stroke="#4A7A2C" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <ellipse cx="26" cy="8" rx="4" ry="2.2" fill="#6DB33F" transform="rotate(-20 26 8)" />
    <circle cx="20" cy="23" r="8" fill="#fff" />
    <path d="M20 17v6l4 2.5" stroke="#1d5f99" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
/** Rotating spike: the blades swing out every second move (red = deadly right now). */
export const RotSpikeArt = ({ on }) => (
  <svg viewBox="0 0 40 40" className={`art rot-spike ${on ? 'on' : 'off'}`}>
    <circle cx="20" cy="30" r="7" fill="#5b6470" stroke="#2f3640" strokeWidth="2" />
    <g className="rs-blades" style={{ transformOrigin: '20px 30px' }}>
      {[-90, -30, 30, 90, 150, 210].map((a) => (
        <path key={a} transform={`rotate(${a} 20 30)`} d={on ? 'M17 24 L20 5 L23 24z' : 'M18 24 L20 17 L22 24z'} fill={on ? '#E0285A' : '#9aa3ad'} stroke={on ? '#8E1236' : '#5b6470'} strokeWidth="1.4" strokeLinejoin="round" />
      ))}
    </g>
    <circle cx="20" cy="30" r="2.6" fill={on ? '#ffd1de' : '#d4d9df'} />
  </svg>
);
/** Breakable brick: cracked stone that gives way to a worm of length 4 or more. */
export const BrickArt = () => (
  <svg viewBox="0 0 40 40" className="art brick">
    <rect x="1" y="2" width="38" height="36" rx="5" fill="#c98a5a" stroke="#7a4a26" strokeWidth="2" />
    <path d="M1 14h38M1 26h38M13 2v12M27 14v12M13 26v12" stroke="#7a4a26" strokeWidth="1.8" />
    <path d="M22 4l-4 8 5 4-4 9" stroke="#3b2210" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="4" y="5" width="8" height="3" rx="1.5" fill="#fff" opacity=".28" />
  </svg>
);
export const WallArt = () => (
  <svg viewBox="0 0 40 40" className="art wall">
    <ellipse cx="20" cy="37" rx="15" ry="3" fill="#000" opacity=".18" />
    <rect x="3" y="12" width="34" height="25" rx="9" style={{ fill: 'var(--wall-front)' }} />
    <rect x="3" y="3" width="34" height="27" rx="10" style={{ fill: 'var(--wall-top)' }} />
    <rect x="8" y="7" width="14" height="5" rx="2.5" fill="#fff" opacity=".35" />
    <circle cx="28" cy="20" r="2.4" fill="#000" opacity=".12" />
  </svg>
);
export const SpikeArt = () => (
  <svg viewBox="0 0 40 40" className="art thorn">
    {[2, 14, 26].map((x) => (
      <path key={x} d={`M${x} 40 L${x + 6} 12 L${x + 12} 40z`} fill="#E0285A" stroke="#8E1236" strokeWidth="1.6" strokeLinejoin="round" />
    ))}
    {[8, 20, 32].map((x) => <path key={x} d={`M${x - 1} 34 L${x} 20`} stroke="#FF8FB0" strokeWidth="2" strokeLinecap="round" />)}
  </svg>
);
export const PitArt = () => (
  <svg viewBox="0 0 40 40" className="art">
    <ellipse cx="20" cy="22" rx="16" ry="13" fill="#8A6B4A" />
    <ellipse cx="20" cy="22" rx="13" ry="10" fill="#2C2118" />
    <ellipse cx="20" cy="24" rx="8" ry="5.5" fill="#150F0A" />
  </svg>
);
export const GateArt = ({ open }) => (
  <svg viewBox="0 0 40 40" className="art">
    <rect x="4" y="6" width="32" height="30" rx="6" fill="#B07A43" opacity={open ? 0.35 : 1} />
    {[11, 20, 29].map((x) => <rect key={x} x={x - 2} y="8" width="4" height="26" rx="2" fill="#8A5C2E" opacity={open ? 0.35 : 1} />)}
    {!open && <><rect x="14" y="17" width="12" height="11" rx="3" fill="#F6B72D" /><path d="M16.5 17v-3.5a3.5 3.5 0 017 0V17" stroke="#C98F10" strokeWidth="2.4" fill="none" /></>}
  </svg>
);
export const KeyArt = () => (
  <svg viewBox="0 0 40 40" className="art key">
    <circle cx="14" cy="16" r="7" fill="#F6B72D" stroke="#C98F10" strokeWidth="2" />
    <circle cx="14" cy="16" r="2.5" fill="#FFF3C4" />
    <path d="M19 21l14 12M27 29l3-3M31 33l3-3" stroke="#C98F10" strokeWidth="4" strokeLinecap="round" />
    <path d="M19 21l14 12" stroke="#F6B72D" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
export const LadybugArt = () => (
  <svg viewBox="0 0 40 40" className="art bug">
    <ellipse cx="20" cy="36" rx="9" ry="2" fill="#000" opacity=".12" />
    <circle cx="20" cy="11" r="5.5" fill="#2B2B2B" />
    <ellipse cx="20" cy="23" rx="12" ry="11" fill="#E5483B" />
    <path d="M20 12v22" stroke="#2B2B2B" strokeWidth="1.8" />
    {[[14, 20], [26, 20], [15, 28], [25, 28]].map(([x, y]) => <circle key={x + y} cx={x} cy={y} r="2.2" fill="#2B2B2B" />)}
    <path d="M16 6l-3-3M24 6l3-3" stroke="#2B2B2B" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
export const BlockArt = () => (
  <svg viewBox="0 0 40 40" className="art saw">
    <g className="saw-spin">
      <path d={Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, b = ((i + 0.5) / 12) * Math.PI * 2; return `${i ? 'L' : 'M'}${20 + 17 * Math.cos(a)} ${20 + 17 * Math.sin(a)} L${20 + 11.5 * Math.cos(b)} ${20 + 11.5 * Math.sin(b)}`; }).join(' ') + 'z'} fill="#D5DCE2" stroke="#7A858D" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="20" cy="20" r="8" fill="#AEB8C0" />
      <circle cx="20" cy="20" r="3" fill="#5E6870" />
    </g>
  </svg>
);
export const PortalArt = ({ active }) => <Portal className={active ? '' : 'portal-off'} />;
export const LeafArt = ({ gone }) => (
  <svg viewBox="0 0 40 40" className={`art leaf ${gone ? 'leaf-gone' : ''}`}>
    <path d="M2 8 Q20 -2 38 8 L38 22 Q20 34 2 22z" fill="#C9D93A" stroke="#7D8A14" strokeWidth="2" strokeDasharray="5 3" strokeLinejoin="round" />
    <path d="M6 14 Q20 20 34 14" stroke="#8FA01C" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M20 6 V26" stroke="#8FA01C" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
export const MushroomArt = () => (
  <svg viewBox="0 0 40 40" className="art mush">
    <rect x="15" y="22" width="10" height="16" rx="4" fill="#F5E6C8" stroke="#D1BE96" strokeWidth="1.4" />
    <path d="M3 25 Q3 6 20 6 Q37 6 37 25 Q37 28 33 28 H7 Q3 28 3 25z" fill="#FF6B8A" stroke="#C93D61" strokeWidth="1.6" />
    <circle cx="13" cy="16" r="3.2" fill="#fff" /><circle cx="25" cy="13" r="2.6" fill="#fff" /><circle cx="29" cy="21" r="2.4" fill="#fff" />
  </svg>
);

/** A wooden block that slides back and forth: it blocks the way but never hurts. */
export const CrateArt = () => (
  <svg viewBox="0 0 40 40" className="art">
    <rect x="3" y="3" width="34" height="34" rx="6" fill="#d79a52" stroke="#7a4a1e" strokeWidth="2.6" />
    <path d="M7 7 L33 33 M33 7 L7 33" stroke="#9a6430" strokeWidth="4" strokeLinecap="round" />
    <rect x="8" y="8" width="24" height="24" rx="3" fill="none" stroke="#7a4a1e" strokeWidth="2" />
  </svg>
);

export const TeleportArt = () => (
  <svg viewBox="0 0 40 40" className="art">
    <circle cx="20" cy="20" r="17" fill="#2a1d5c" />
    <g className="tp-spin">
      {[14, 9.5, 5].map((r, i) => <circle key={r} cx="20" cy="20" r={r} fill="none" stroke={['#5ef0ff', '#b98bff', '#ff8fe0'][i]} strokeWidth="2.6" strokeDasharray={`${r * 2.2} ${r * 1.2}`} strokeLinecap="round" />)}
    </g>
  </svg>
);
export const OneWayArt = ({ left }) => (
  <svg viewBox="0 0 40 40" className="art">
    <rect x="3" y="3" width="34" height="34" rx="8" fill="#fff3b0" stroke="#c88a10" strokeWidth="2" />
    <g transform={left ? 'rotate(180 20 20)' : undefined} fill="none" stroke="#d9720f" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 11l9 9-9 9M21 11l9 9-9 9" />
    </g>
  </svg>
);
export const SwitchArt = ({ on }) => (
  <svg viewBox="0 0 40 40" className="art">
    <rect x="7" y="28" width="26" height="10" rx="4" fill="#6b7480" />
    <path d={on ? 'M20 30L30 12' : 'M20 30L10 12'} stroke="#c9d1da" strokeWidth="4" strokeLinecap="round" />
    <circle cx={on ? 30 : 10} cy="12" r="6" fill={on ? '#4cc24a' : '#e5483b'} stroke="#fff" strokeWidth="1.5" />
  </svg>
);
export const PlateArt = ({ down }) => (
  <svg viewBox="0 0 40 40" className="art">
    <rect x="4" y="34" width="32" height="6" rx="2" fill="#5b6470" />
    <rect x="8" y={down ? 33 : 29} width="24" height="6" rx="3" fill={down ? '#4cc24a' : '#3fa9f5'} />
  </svg>
);
export const BarDoorArt = ({ open, color }) => (
  <svg viewBox="0 0 40 40" className="art">
    <rect x="3" y="2" width="34" height="5" rx="2" fill={color} />
    {[8, 17, 26].map((x) => <rect key={x} x={x} y="5" width="6" height={open ? 8 : 34} rx="3" fill={color} stroke="#0004" strokeWidth="1" />)}
  </svg>
);
export const BoxArt = () => (
  <svg viewBox="0 0 40 40" className="art">
    <rect x="3" y="4" width="34" height="34" rx="7" fill="#9aa7b8" stroke="#4f5b6c" strokeWidth="2.6" />
    <rect x="9" y="10" width="22" height="22" rx="4" fill="#b8c4d4" />
    <path d="M13 21h14M17 17l-4 4 4 4M23 17l4 4-4 4" stroke="#4f5b6c" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Static art for one map character (board tiles and the level editor). */
export const MechTile = ({ t, switched, plateOn }) => {
  if (t === 'T') return <TeleportArt />;
  if (t === '>' || t === '<') return <OneWayArt left={t === '<'} />;
  if (t === 'X') return <SwitchArt on={switched} />;
  if (t === 'D') return <BarDoorArt open={switched} color="#e5483b" />;
  if (t === 'Q') return <PlateArt down={plateOn} />;
  if (t === 'E') return <BarDoorArt open={plateOn} color="#2e86d6" />;
  return null;
};
