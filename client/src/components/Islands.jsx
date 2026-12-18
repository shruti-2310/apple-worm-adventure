// Original decoration art for the five worlds on the level map.
const pine = (x, y, s, c) => <g key={`p${x}`} transform={`translate(${x} ${y}) scale(${s})`}><rect x="-5" y="0" width="10" height="22" fill="#7a4d24" /><path d="M0-70 L26-28 H12 L34 6 H-34 L-12-28 H-26Z" fill={c} /></g>;
const crystal = (x, y, s, c, d) => <g key={`c${x}${y}`} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-16 0 L-20-52 L0-84 L20-52 L16 0Z" fill={c} /><path d="M0-84 L20-52 L16 0 L0 0Z" fill={d} /><path d="M-9-52 L0-70 V-8" stroke="#fff" strokeWidth="3" opacity=".5" fill="none" /></g>;
const lolly = (x, y, s, c) => <g key={`l${x}`} transform={`translate(${x} ${y}) scale(${s})`}><rect x="-4" y="-40" width="8" height="62" rx="4" fill="#fff" /><circle cy="-58" r="28" fill={c} /><path d="M0-58a6 6 0 016 6 12 12 0 01-18 0 18 18 0 0130-10 24 24 0 01-6 30" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></g>;
const peak = (x, y, s) => <g key={`k${x}`} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-60 0 L-8-110 L8-88 L20-100 L60 0Z" fill="#8fc0ea" /><path d="M-31-60 L-8-110 L8-88 L20-100 L36-58 L18-70 L4-54 L-12-72Z" fill="#fff" /></g>;
const tower = (x, h, w) => <g key={`t${x}`}><rect x={x - w / 2} y={-h} width={w} height={h} fill="#3d3650" /><path d={`M${x - w / 2 - 6} ${-h} L${x} ${-h - 38} L${x + w / 2 + 6} ${-h}Z`} fill="#241f33" /><path d={`M${x} ${-h - 38} v-16 h18 l-5 6 5 6 h-18`} fill="#d6453a" stroke="#7a1f18" /><rect x={x - 5} y={-h + 16} width="10" height="16" rx="5" fill="#ffb347" /></g>;

const ART = [
  <g key="forest">{pine(60, 190, 1.2, '#3f8a2c')}{pine(108, 196, 0.85, '#57a83c')}{pine(236, 192, 1.35, '#2f7a30')}<g fill="#6cbb45"><circle cx="160" cy="185" r="30" /><circle cx="190" cy="196" r="22" /><circle cx="132" cy="198" r="20" /></g><g fill="#ff8fc1"><circle cx="150" cy="208" r="5" /><circle cx="200" cy="210" r="5" /></g></g>,
  <g key="candy">{lolly(70, 190, 1.15, '#ff5fa2')}{lolly(232, 196, 0.95, '#7fd1c6')}<g><path d="M110 212 q40-90 80 0Z" fill="#f7a8c8" /><path d="M126 176 q24-40 48 0 q-12 10-24 0 q-12 10-24 0Z" fill="#fff" /><circle cx="150" cy="142" r="9" fill="#e8332a" /></g></g>,
  <g key="cave">{crystal(80, 212, 1.05, '#9b6ae0', '#6c3fb8')}{crystal(150, 208, 1.75, '#b183f0', '#7a49c8')}{crystal(216, 212, 1.2, '#8a55d6', '#5c32a6')}{crystal(118, 216, 0.6, '#d2a8ff', '#9b6ae0')}{crystal(252, 216, 0.55, '#d2a8ff', '#9b6ae0')}</g>,
  <g key="ice">{peak(105, 214, 1.15)}{peak(205, 214, 1.4)}{pine(50, 196, 0.9, '#8fbfd8')}{pine(262, 200, 0.75, '#a9d2e6')}</g>,
  <g key="castle" transform="translate(150 214)">{tower(-66, 82, 34)}{tower(66, 82, 34)}<rect x="-52" y="-66" width="104" height="66" fill="#4a425e" /><path d="M-52-66h14v-10h14v10h14v-10h20v10h14v-10h14v10h14v10h-104Z" fill="#4a425e" />{tower(0, 116, 38)}<path d="M-16 0 v-24 a16 16 0 0132 0 v24Z" fill="#1c1826" /></g>,
];

export default function IslandArt({ world }) {
  return <svg className="island-art" viewBox="0 0 300 220" preserveAspectRatio="xMidYMax meet" aria-hidden="true">{ART[world]}</svg>;
}
