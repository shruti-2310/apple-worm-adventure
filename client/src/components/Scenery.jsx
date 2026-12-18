// Illustrated, world-themed backgrounds (original vector art, no copied assets).
// 0 Garden · 1 Sunset · 2 Night · 3 Snow · 4 Lava

const Tree = ({ x, y, s = 1, trunk = '#8a5a2b', leaf = '#4fae3a', leaf2 = '#6cc84e' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-5" y="-6" width="10" height="34" rx="4" fill={trunk} />
    <circle cx="0" cy="-30" r="30" fill={leaf} />
    <circle cx="-16" cy="-18" r="20" fill={leaf2} />
    <circle cx="17" cy="-20" r="19" fill={leaf2} />
  </g>
);
const Pine = ({ x, y, s = 1, fill = '#2f7d45', snow = false, trunk = '#6b4423' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-4" y="0" width="8" height="18" fill={trunk} />
    <path d="M0 -70 L26 -28 H-26Z" fill={fill} />
    <path d="M0 -48 L32 0 H-32Z" fill={fill} />
    {snow && <path d="M0 -70 L12 -50 L4 -54 L0 -48 L-5 -54 L-12 -50Z M0 -48 L16 -22 L6 -28 L0 -20 L-7 -28 L-16 -22Z" fill="#fff" />}
  </g>
);
const Flower = ({ x, y, c = '#ff7ab0' }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-1" y="0" width="2" height="12" fill="#3f9a32" />
    {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 5} cy={Math.sin((a * Math.PI) / 180) * 5 - 2} r="3.6" fill={c} />)}
    <circle cx="0" cy="-2" r="2.6" fill="#ffe27a" />
  </g>
);
const House = ({ x, y, wall = '#5a4a8a', roof = '#2d2458' }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-18" y="-26" width="36" height="26" fill={wall} />
    <path d="M-23 -26 L0 -46 L23 -26Z" fill={roof} />
    <rect x="-11" y="-19" width="8" height="9" rx="1.5" fill="#ffd86b" /><rect x="3" y="-19" width="8" height="9" rx="1.5" fill="#ffd86b" />
  </g>
);

function Garden() {
  return (
    <>
      <path d="M0 290 Q200 210 420 280 T820 262 T1200 285 V400H0Z" fill="#b7e68c" />
      <g className="windmill" transform="translate(640 232)">
        <path d="M-9 40 L-5 0 H5 L9 40Z" fill="#f4ead2" /><rect x="-7" y="-4" width="14" height="6" fill="#c0392b" />
        <g className="blades"><path d="M0 0 L-4 -36 H4Z M0 0 L36 -4 V4Z M0 0 L4 36 H-4Z M0 0 L-36 4 V-4Z" fill="#fff" stroke="#c9bfa3" strokeWidth="1" /></g>
      </g>
      <path d="M0 338 Q300 268 600 330 T1200 318 V400H0Z" fill="#8fd45c" />
      <Tree x={470} y={318} s={0.9} /><Tree x={740} y={314} s={1.05} /><Tree x={300} y={322} s={0.8} leaf="#58b844" /><Tree x={930} y={320} s={0.85} /><Tree x={110} y={326} s={1} /><Tree x={1090} y={324} s={0.95} />
      <path d="M0 372 Q300 342 600 366 T1200 360 V400H0Z" fill="#79c84a" />
      {[420, 455, 500, 560, 640, 690, 760, 820].map((x, i) => <Flower key={x} x={x} y={372 + (i % 3) * 6} c={['#ff7ab0', '#fff', '#ffd23f', '#b98cff'][i % 4]} />)}
      <g className="flutter"><path d="M560 200 q-8 -10 -14 0 q6 8 14 0 q8 8 14 0 q-6 -10 -14 0z" fill="#ff9ccf" /></g>
      <g className="flutter b"><path d="M690 170 q-8 -10 -14 0 q6 8 14 0 q8 8 14 0 q-6 -10 -14 0z" fill="#ffd23f" /></g>
    </>
  );
}

function Sunset() {
  return (
    <>
      <path d="M0 280 Q220 200 460 270 T860 250 T1200 275 V400H0Z" fill="#e8956b" />
      <path d="M0 330 Q300 262 620 324 T1200 312 V400H0Z" fill="#b5605a" />
      <g className="balloon"><ellipse cx="520" cy="150" rx="30" ry="36" fill="#ff6b6b" /><path d="M490 150 Q520 100 550 150" fill="#ffd23f" opacity=".9" /><path d="M500 180 L512 206 H528 L540 180" fill="none" stroke="#7a3b2b" strokeWidth="2" /><rect x="510" y="206" width="20" height="12" rx="3" fill="#8a5a2b" /></g>
      <g className="balloon b"><ellipse cx="730" cy="190" rx="20" ry="24" fill="#6bb6ff" /><path d="M710 190 Q730 156 750 190" fill="#fff" opacity=".8" /><rect x="723" y="224" width="14" height="9" rx="2" fill="#8a5a2b" /><path d="M714 208 L723 224 M746 208 L737 224" stroke="#7a3b2b" strokeWidth="1.5" /></g>
      <Tree x={430} y={316} s={0.9} trunk="#5a2d3c" leaf="#6b3a4e" leaf2="#7d4660" /><Tree x={760} y={312} s={1} trunk="#5a2d3c" leaf="#6b3a4e" leaf2="#7d4660" /><Tree x={150} y={326} s={1.1} trunk="#5a2d3c" leaf="#6b3a4e" leaf2="#7d4660" /><Tree x={1030} y={324} s={1} trunk="#5a2d3c" leaf="#6b3a4e" leaf2="#7d4660" />
      <path d="M0 372 Q300 346 600 368 T1200 362 V400H0Z" fill="#8f4a52" />
      <g fill="#4a2535"><path d="M600 120 q-10 -8 -20 0 q10 -3 20 0z M640 100 q-10 -8 -20 0 q10 -3 20 0z M660 134 q-8 -6 -16 0 q8 -2 16 0z" /></g>
    </>
  );
}

function Night() {
  return (
    <>
      <path d="M0 280 Q220 210 460 272 T860 255 T1200 278 V400H0Z" fill="#35317a" />
      <House x={520} y={296} /><House x={600} y={290} wall="#6a58a8" /><House x={690} y={298} wall="#5a4a8a" roof="#3a2f78" />
      <path d="M0 336 Q300 276 620 330 T1200 318 V400H0Z" fill="#2a2766" />
      <Pine x={420} y={330} s={0.9} fill="#1f1d55" trunk="#2a1f4a" /><Pine x={780} y={326} s={1.1} fill="#1f1d55" trunk="#2a1f4a" /><Pine x={240} y={334} s={1} fill="#1f1d55" trunk="#2a1f4a" /><Pine x={960} y={332} s={0.95} fill="#1f1d55" trunk="#2a1f4a" /><Pine x={90} y={338} s={1.1} fill="#1f1d55" trunk="#2a1f4a" /><Pine x={1100} y={336} s={1} fill="#1f1d55" trunk="#2a1f4a" />
      <path d="M0 376 Q300 352 600 372 T1200 366 V400H0Z" fill="#1c1a4a" />
      {[[470, 250], [560, 232], [650, 262], [740, 240], [520, 310], [700, 300], [610, 340]].map(([x, y], i) => <circle key={i} className="firefly" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy={y} r="3" fill="#ffe97a" />)}
    </>
  );
}

function Snow() {
  return (
    <>
      <path d="M0 300 L120 170 L200 260 L330 130 L460 270 L560 190 L700 290 L830 150 L960 280 L1080 200 L1200 290 V400H0Z" fill="#c7dcf3" />
      <path d="M330 130 L296 176 L322 168 L336 184 L352 166 L372 176Z M830 150 L800 190 L824 182 L836 198 L852 180 L872 190Z M120 170 L94 204 L116 198 L130 210 L146 196Z" fill="#fff" />
      <path d="M0 330 Q300 280 620 326 T1200 312 V400H0Z" fill="#eaf5fd" />
      <Pine x={440} y={322} s={0.9} fill="#2f6b5a" snow trunk="#5a4030" /><Pine x={770} y={318} s={1.1} fill="#2f6b5a" snow trunk="#5a4030" /><Pine x={250} y={326} s={1} fill="#2f6b5a" snow trunk="#5a4030" /><Pine x={980} y={324} s={0.95} fill="#2f6b5a" snow trunk="#5a4030" /><Pine x={90} y={330} s={1.1} fill="#2f6b5a" snow trunk="#5a4030" />
      <g transform="translate(610 338)"><circle cx="0" cy="0" r="22" fill="#fff" /><circle cx="0" cy="-30" r="16" fill="#fff" /><circle cx="-5" cy="-33" r="2" fill="#223" /><circle cx="5" cy="-33" r="2" fill="#223" /><path d="M0 -29 L14 -26 L0 -24Z" fill="#ff8a3d" /><rect x="-12" y="-52" width="24" height="9" fill="#d6453a" /><rect x="-8" y="-60" width="16" height="10" fill="#d6453a" /></g>
      <g transform="translate(900 348)"><path d="M-34 0 A34 30 0 0 1 34 0Z" fill="#fff" stroke="#bcd8ee" strokeWidth="2" /><path d="M-10 0 A10 14 0 0 1 10 0Z" fill="#4a6fa0" /></g>
      <path d="M0 376 Q300 356 600 372 T1200 366 V400H0Z" fill="#f7fcff" />
    </>
  );
}

function Lava() {
  return (
    <>
      <path d="M0 300 Q300 250 600 290 T1200 280 V400H0Z" fill="#4a2424" />
      <g>
        <path d="M430 340 L560 120 H660 L800 340Z" fill="#3a1c1c" />
        <path d="M560 120 L580 106 L600 118 L620 104 L640 116 L660 120Z" fill="#ff8a3d" />
        <path d="M600 124 Q596 190 560 250 Q600 240 610 300 Q630 230 650 190 Q640 150 622 126Z" fill="#ff6a2b" opacity=".9" />
        <circle className="glow" cx="610" cy="112" r="46" fill="#ff8a3d" opacity=".35" />
      </g>
      <path d="M0 340 Q300 296 620 336 T1200 324 V400H0Z" fill="#33191a" />
      <path d="M180 400 Q220 366 260 372 T360 366 L380 400Z M820 400 Q860 372 920 376 T1040 370 L1060 400Z" fill="#ff7a2b" opacity=".85" />
      <path d="M0 378 Q300 358 600 376 T1200 370 V400H0Z" fill="#241012" />
      <g fill="#4a2a2a"><path d="M330 340 l16 -26 l16 26z M900 336 l12 -20 l14 20z M80 346 l14 -22 l14 22z M1120 342 l12 -22 l14 22z" /></g>
      {[[500, 300], [560, 330], [640, 310], [700, 335], [760, 305], [450, 330]].map(([x, y], i) => <circle key={i} className="ember" style={{ animationDelay: `${i * 0.7}s` }} cx={x} cy={y} r="2.6" fill="#ffb347" />)}
    </>
  );
}

const ART = [Garden, Sunset, Night, Snow, Lava];

/** Just the illustration (used by the level map bands and the wardrobe previews). */
export function WorldArt({ world = 0 }) {
  const Art = ART[world] || Garden;
  return <Art />;
}
const BODY = ['sun', 'sun low', 'moon', 'sun pale', 'glowball'];

export default function Scenery({ world = 0 }) {
  const Art = ART[world] || Garden;
  return (
    <div className="scene" aria-hidden="true">
      <i className={`sky-body ${BODY[world] || 'sun'}`} />
      <i className="cl c1" /><i className="cl c2" /><i className="cl c3" /><i className="fall" />
      <svg className="scenery" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice">
        <Art />
      </svg>
    </div>
  );
}
