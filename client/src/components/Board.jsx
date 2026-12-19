import { memo, useEffect, useRef, useState } from 'react';
import { parseLevel, remainingItems, moverCells, objectiveMet, step, plateHeld, spikeActive } from '../game/core/engine';
import { AppleArt, SpikeArt, PitArt, GateArt, KeyArt, LadybugArt, BlockArt, CrateArt, PortalArt, LeafArt, MushroomArt, BoxArt, MechTile, ClockAppleArt, RotSpikeArt, BrickArt } from './Tiles';
import { ParticleLayer } from './Particles';
import { skinSpec } from '../economy/cosmetics';
import SnakePart from './SnakePart';
import SnakeBody from './SnakeBody';

const cellPos = (r, c) => ({ transform: `translate(calc(var(--cell) * ${c}), calc(var(--cell) * ${r}))` });

function headAngle(worm) {
  if (worm.length < 2 || Math.abs(worm[0][0] - worm[1][0]) + Math.abs(worm[0][1] - worm[1][1]) > 1) return 0; // just teleported
  const dr = worm[0][0] - worm[1][0];
  const dc = worm[0][1] - worm[1][1];
  if (dc > 0) return 0;
  if (dr > 0) return 90;
  if (dc < 0) return 180;
  return 270;
}

function hintCells(level, state, path) {
  if (!path) return [];
  // play the moves out so the dots follow slides and falls
  let s = state;
  return path.map((d, i) => {
    s = step(level, s, d).state;
    return { r: s.worm[0][0], c: s.worm[0][1], n: i + 1 };
  });
}

const StaticGrid = memo(function StaticGrid({ level, portalActive, crumbled, switched, plateOn, spikeOn, broken }) {
  const p = parseLevel(level);
  const solid = (r, c) => r >= 0 && c >= 0 && r < p.rows && c < p.cols && ('#IJ'.includes(p.grid[r][c]));
  const cells = [];
  for (let r = 0; r < p.rows; r++) {
    for (let c = 0; c < p.cols; c++) {
      const t = p.grid[r][c];
      let cls = (r + c) % 2 ? 'cell alt' : 'cell';
      let style;
      if ('#IJ'.includes(t)) {
        const T = !solid(r - 1, c), B = !solid(r + 1, c), Lf = !solid(r, c - 1), Rt = !solid(r, c + 1);
        const rad = (x, v) => (x ? v : '0px');
        style = { borderRadius: `${rad(T && Lf, '18px')} ${rad(T && Rt, '18px')} ${rad(B && Rt, '46%')} ${rad(B && Lf, '46%')}` };
        cls += ` blk${T ? ' top' : ''}${B ? ' bot' : ''}${t === 'I' ? ' ice' : t === 'J' ? ' jelly' : ''}`;
      }
      cells.push(
        <div key={r + '-' + c} className={cls} style={style}>
          {t === '^' && <SpikeArt />}
          {t === 'o' && <PitArt />}
          {t === 'L' && <GateArt open={false} />}
          {t === 'P' && <PortalArt active={portalActive} />}
          {t === 'C' && <LeafArt gone={!!(crumbled & (1 << p.leafIndex[r + ',' + c]))} />}
          {t === 'S' && <MushroomArt />}
          {t === 'V' && <RotSpikeArt on={spikeOn} />}
          {t === 'H' && !(broken & (1 << p.brickIndex[r + ',' + c])) && <BrickArt />}
          <MechTile t={t} switched={switched} plateOn={plateOn} />
        </div>
      );
    }
  }
  return <div className="grid" style={{ gridTemplateColumns: `repeat(${p.cols}, var(--cell))` }}>{cells}</div>;
});

// Runs 0 -> 1 after the worm grows, so the apple can be seen travelling down its body.
function useGulp(length) {
  const [gulp, setGulp] = useState(null);
  const last = useRef(length);
  useEffect(() => {
    const grew = length > last.current;
    last.current = length;
    if (!grew) return undefined;
    let frame;
    let start;
    const step = (now) => {
      start ??= now;
      const k = (now - start) / 750;
      setGulp(k < 1 ? k : null);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); setGulp(null); };
  }, [length]);
  return gulp;
}

export default function Board({ level, state, hint, fx, onClickCell, particleRef, skin, hat, accessory }) {
  const p = parseLevel(level);
  const items = remainingItems(level, state);
  const movers = moverCells(level, state);
  const met = objectiveMet(level, state);
  const gateOpen = state.hasKey;
  const hints = hintCells(level, state, hint);
  const angle = headAngle(state.worm);
  const gulp = useGulp(state.worm.length);
  const low = Math.max(...state.worm.map((q) => q[0]));
  const feet = state.worm.filter((q) => q[0] === low).map((q) => q[1]);
  const mid = (Math.min(...feet) + Math.max(...feet) + 1) / 2;

  return (
    <div
      className={`board ${fx ? 'fx-' + fx : ''} ${state.fell ? 'falling' : ''} ${state.slid || state.bounced ? 'sliding' : ''} ${state.status === 'completed' ? 'won' : ''}`}
      style={{ '--cols': p.cols, '--rows': p.rows }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onClickCell?.((e.clientY - rect.top) / rect.height * p.rows, (e.clientX - rect.left) / rect.width * p.cols);
      }}
      role="application"
      aria-label={`Puzzle board ${p.rows} by ${p.cols}`}
    >
      <div className="lava" aria-hidden="true"><i /><i /><i /></div>
      <StaticGrid level={level} portalActive={met} crumbled={state.crumbled || 0} switched={state.switched} plateOn={plateHeld(level, state)} spikeOn={spikeActive(state.moves + 1)} broken={state.broken || 0} />
      {state.boxes.map((b, i) => <div key={`b${i}`} className="obj mover" style={cellPos(b[0], b[1])}><BoxArt /></div>)}
      {gateOpen && p.grid.flatMap((row, r) => row.map((t, c) => (t === 'L' ? <div key={`g${r}${c}`} className="obj" style={cellPos(r, c)}><GateArt open /></div> : null)))}
      {items.map((it) => (
        <div key={`i${it.r}-${it.c}`} className="obj item" style={cellPos(it.r, it.c)}>
          {it.type === 'K' ? <KeyArt /> : it.type === 'R' ? <LadybugArt /> : it.type === 'Y' ? <ClockAppleArt /> : <AppleArt type={it.type} />}
        </div>
      ))}
      {p.movers.map((mv, i) => { const rs = mv.path.map((q) => q[0]), cs = mv.path.map((q) => q[1]); return <div key={`rail${i}`} className="rail" style={{ top: `calc(var(--cell) * ${Math.min(...rs) + 0.5})`, left: `calc(var(--cell) * ${Math.min(...cs) + 0.5})`, width: `calc(var(--cell) * ${Math.max(...cs) - Math.min(...cs)})`, height: `calc(var(--cell) * ${Math.max(...rs) - Math.min(...rs)})` }} />; })}
      {movers.map((m, i) => (
        <div key={`m${i}`} className="obj mover" style={cellPos(m[0], m[1])}>{p.movers[i].block ? <CrateArt /> : <BlockArt />}</div>
      ))}
      {hints.map((h) => (
        <div key={`h${h.n}`} className="obj hint-dot" style={cellPos(h.r, h.c)}><span>{h.n}</span></div>
      ))}
      <SnakeBody spec={skin || skinSpec()} cells={state.worm} rows={p.rows} cols={p.cols} dead={state.status === 'failed'} gulp={gulp} origin={`${(mid / p.cols) * 100}% ${((low + 1) / p.rows) * 100}%`} />
      {state.fell > 0 && (
        <div key={state.worm[0].join()} className="obj dust" style={{ transform: `translate(calc(var(--cell) * ${mid - 0.5}), calc(var(--cell) * ${low}))`, '--spread': feet.length }} aria-hidden="true">
          <i /><i /><i /><i />
        </div>
      )}
      <div className={`obj seg head ${state.status === 'failed' ? 'dead' : ''} ${gulp != null && gulp < 0.35 ? 'chomp' : ''}`} style={{ ...cellPos(state.worm[0][0], state.worm[0][1]), zIndex: 60 }}>
        <SnakePart spec={skin || skinSpec()} left={angle === 180} hat={hat} accessory={accessory} dead={state.status === 'failed'} />
      </div>
      <ParticleLayer ref={particleRef} />
    </div>
  );
}
