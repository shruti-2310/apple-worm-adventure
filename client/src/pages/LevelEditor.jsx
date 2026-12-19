import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, get, post, put } from '../services/api';
import { useToast } from '../context/ToastContext';
import { AppleArt, ClockAppleArt, RotSpikeArt, BrickArt, BlockArt, CrateArt, SpikeArt, PitArt, GateArt, KeyArt, LadybugArt, PortalArt, LeafArt, MushroomArt, BoxArt, MechTile } from '../components/Tiles';

const PALETTE = [
  ['.', 'Air'], ['#', 'Platform'], ['I', 'Ice'], ['J', 'Jelly'], ['C', 'Leaf'], ['S', 'Spring'], ['^', 'Thorns'], ['o', 'Pit'],
  ['@', 'Worm'], ['P', 'Portal'], ['a', 'Apple'], ['G', 'Golden'], ['B', 'Mega'], ['M', 'Mystery'], ['K', 'Key'], ['L', 'Gate'], ['R', 'Ladybug'],
  ['T', 'Teleport'], ['X', 'Switch'], ['D', 'Red door'], ['Q', 'Plate'], ['E', 'Blue door'], ['>', 'One-way →'], ['<', 'One-way ←'], ['O', 'Block'],
  ['Y', 'Time apple'], ['V', 'Rot. spike'], ['H', 'Brick'], ['~saw', 'Moving saw'], ['~crate', 'Moving block'],
];

function Cell({ t }) {
  if ('#IJ'.includes(t)) return <span className={`ed-solid ${t === 'I' ? 'ice' : t === 'J' ? 'jelly' : ''}`} />;
  if ('aGBM'.includes(t)) return <AppleArt type={t} />;
  if (t === 'Y') return <ClockAppleArt />;
  if (t === 'V') return <RotSpikeArt on />;
  if (t === 'H') return <BrickArt />;
  if (t === '~saw') return <BlockArt />;
  if (t === '~crate') return <CrateArt />;
  if (t === '@') return <span className="ed-worm">🐛</span>;
  const art = { '^': <SpikeArt />, o: <PitArt />, L: <GateArt />, P: <PortalArt active />, C: <LeafArt />, S: <MushroomArt />, K: <KeyArt />, R: <LadybugArt />, O: <BoxArt /> }[t];
  return art || <MechTile t={t} />;
}

const blank = (rows, cols) => Array.from({ length: rows }, (_, r) => (r === rows - 2 ? '#'.repeat(cols) : '.'.repeat(cols)));
const resize = (map, rows, cols) => Array.from({ length: rows }, (_, r) => (map[r] || '').padEnd(cols, '.').slice(0, cols));

export default function LevelEditor() {
  const toast = useToast();
  const [map, setMap] = useState(() => blank(7, 9));
  const [brush, setBrush] = useState('#');
  const [name, setName] = useState('');
  const [type, setType] = useState('classic');
  const [target, setTarget] = useState(2);
  const [moveLimit, setMoveLimit] = useState(30);
  const [movers, setMovers] = useState([]); // [{ from:[r,c], to:[r,c], block }]
  const [pending, setPending] = useState(null); // first click of a moving obstacle
  const [timeLimit, setTimeLimit] = useState('');
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => get('/admin/custom-levels').then((d) => setList(d.levels)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  const rows = map.length;
  const cols = map[0].length;

  const paint = (r, c) => {
    if (brush.startsWith('~')) {
      // moving saw / block: click its start cell, then its end cell (same row or column)
      if (!pending) return setPending({ from: [r, c], block: brush === '~crate' });
      setMovers((ms) => [...ms, { from: pending.from, to: [r, c], block: pending.block }].slice(-3));
      return setPending(null);
    }
    paintTile(r, c);
  };
  const paintTile = (r, c) => setMap((m) => m.map((row, i) => {
    // only one worm and one portal
    let next = brush === '@' || brush === 'P' ? row.replaceAll(brush, '.') : row;
    if (i === r) next = next.slice(0, c) + brush + next.slice(c + 1);
    return next;
  }));

  const act = async (fn, done) => {
    setBusy(true);
    try {
      const r = await fn();
      toast({ kind: 'success', title: done(r) });
      load();
    } catch (e) { toast({ kind: 'error', title: e.message }); } finally { setBusy(false); }
  };
  const save = (published) => act(
    () => post('/admin/custom-levels', { name, map, objective: { type, target: Number(target) }, moveLimit: Number(moveLimit), timeLimit: timeLimit ? Number(timeLimit) : null, movers, published }),
    (r) => `Saved. Solvable in ${r.level.par} moves`
  );

  return (
    <div>
      <div className="card pad editor">
        <div className="ed-controls">
          <label>Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></label>
          <label>Rows<input type="number" min={5} max={10} value={rows} onChange={(e) => setMap(resize(map, Math.min(10, Math.max(5, +e.target.value || 5)), cols))} /></label>
          <label>Columns<input type="number" min={6} max={14} value={cols} onChange={(e) => setMap(resize(map, rows, Math.min(14, Math.max(6, +e.target.value || 6))))} /></label>
          <label>Objective<select value={type} onChange={(e) => setType(e.target.value)}>
            {['classic', 'collection', 'length', 'rescue', 'key_gate', 'limited_moves', 'perfect_route'].map((o) => <option key={o}>{o}</option>)}
          </select></label>
          {['collection', 'length', 'rescue'].includes(type) && <label>Target<input type="number" min={1} max={20} value={target} onChange={(e) => setTarget(e.target.value)} /></label>}
          <label>Time limit (s, optional)<input type="number" min={10} max={300} value={timeLimit} onChange={(e) => setTimeLimit(e.target.value)} placeholder="none" /></label>
          {type === 'limited_moves' && <label>Move limit<input type="number" min={1} max={200} value={moveLimit} onChange={(e) => setMoveLimit(e.target.value)} /></label>}
        </div>
        <div className="ed-palette">
          {PALETTE.map(([t, l]) => <button key={t} type="button" className={brush === t ? 'on' : ''} onClick={() => setBrush(t)}><span className="ed-ic"><Cell t={t} /></span>{l}</button>)}
        </div>
        <div className="ed-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 44px))` }}>
          {map.flatMap((row, r) => [...row].map((t, c) => <button key={`${r}-${c}`} type="button" aria-label={`row ${r + 1} column ${c + 1}`} onClick={() => paint(r, c)}><Cell t={t} />{movers.map((m, i) => (m.from[0] === r && m.from[1] === c ? <b key={i} className="ed-mark">{m.block ? '🟫' : '⚙️'}</b> : m.to[0] === r && m.to[1] === c ? <b key={i} className="ed-mark end">⛔</b> : null))}{pending && pending.from[0] === r && pending.from[1] === c && <b className="ed-mark">▶</b>}</button>))}
        </div>
        {pending && <p className="muted small">Now click the END cell of the moving {pending.block ? 'block' : 'saw'} (same row or column).</p>}
        {!!movers.length && <p className="muted small">Moving obstacles: {movers.map((m, i) => <span key={i} className="ed-mv">{m.block ? '🟫' : '⚙️'} ({m.from[0] + 1},{m.from[1] + 1}) → ({m.to[0] + 1},{m.to[1] + 1}) <button type="button" className="btn btn-link" onClick={() => setMovers(movers.filter((_, k) => k !== i))}>remove</button> </span>)}</p>}
        <p className="muted small">The worm is 3 long and faces right: leave two empty cells to its left.</p>
        <div className="row-buttons">
          <button className="btn btn-primary" disabled={busy} onClick={() => save(true)}>Check &amp; publish</button>
          <button className="btn btn-secondary" disabled={busy} onClick={() => save(false)}>Save draft</button>
          <button className="btn btn-secondary" onClick={() => { setMap(blank(rows, cols)); setMovers([]); setPending(null); }}>Clear</button>
        </div>
      </div>
      <h3 className="section-title">Saved levels</h3>
      <div className="card list">
        {!list.length && <p className="muted pad">No custom levels yet.</p>}
        {list.map((l) => (
          <div key={l.id} className="ed-row">
            <b>{l.name}</b><span className="muted">par {l.par} · {l.published ? 'published' : 'draft'}</span>
            <Link className="btn btn-secondary btn-sm" to={`/custom/${l.id}`}>Play</Link>
            <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(() => put(`/admin/custom-levels/${l.id}`, { published: !l.published }), () => (l.published ? 'Unpublished' : 'Published'))}>{l.published ? 'Unpublish' : 'Publish'}</button>
            <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(() => api('DELETE', `/admin/custom-levels/${l.id}`), () => 'Deleted')}>Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
