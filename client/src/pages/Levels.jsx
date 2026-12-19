import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import { TOTAL_LEVELS, getLevel } from '../game/core/levels';
import { getProgress } from '../services/gameService';
import IslandArt from '../components/Islands';
import { ForestArt } from '../components/Forest';
import { WORLD_NAMES, worldOfLevel, artOfWorld } from '../economy/cosmetics';
import { getCustomLevels } from '../services/gameService';
import * as audio from '../game/audio';

// Node positions (percent of an island column). The open world shows all ten levels, the others their first and last.
const OPEN = [[6, 66], [16, 76], [26, 65], [36, 76], [45, 64], [55, 75], [64, 63], [74, 74], [83, 62], [93, 72]];
const CLOSED = [[28, 68], [72, 72]];
const line = (pts) => `M0 70 ${pts.map(([x, y]) => `L${x} ${y}`).join(' ')} L100 70`;

export default function Levels() {
  useTitle('Levels');
  const { user } = useAuth();
  const current = Math.min(user.currentLevel, TOTAL_LEVELS);
  const [open, setOpen] = useState(() => worldOfLevel(current));
  const [prog, setProg] = useState({});
  const [chapter, setChapter] = useState(() => Math.floor(worldOfLevel(current) / 5));
  const [community, setCommunity] = useState([]);
  const rowRef = useRef(null);
  useEffect(() => { getCustomLevels().then((d) => setCommunity(d.levels)).catch(() => {}); }, []);
  useEffect(() => {
    getProgress().then((d) => setProg(Object.fromEntries((d.progress || []).map((p) => [p.levelId, p])))).catch(() => {});
  }, []);

  const node = (id, [x, y], playable) => {
    const locked = id > user.currentLevel;
    const p = prog[id];
    const isCur = id === current && !p?.completed;
    const st = p?.stars || 0;
    const boss = id % 10 === 0;
    const cls = `lv ${locked ? 'locked' : p?.completed ? 'done' : 'open'} ${isCur ? 'cur' : ''}`;
    const style = { left: `${x}%`, top: `${y}%` };
    const inner = (
      <>
        {boss && <span className="lv-crown" aria-hidden="true">👑</span>}
        {id}
        {locked ? <span className="lv-lock" aria-hidden="true">🔒</span> : <span className="lv-stars">{[0, 1, 2].map((k) => <i key={k} className={k < st ? 'on' : ''}>★</i>)}</span>}
        {isCur && <span className="lv-play">PLAY</span>}
      </>
    );
    return !locked && playable
      ? <Link key={id} to={`/game/${id}`} className={cls} style={style} aria-label={`Level ${id}, ${st} stars`} onClick={() => audio.play('click')}>{inner}</Link>
      : <span key={id} className={cls} style={style} aria-label={`Level ${id}${locked ? ' locked' : ''}`}>{inner}</span>;
  };

  return (
    <div className="fill">
    <div className="wcards" role="tablist" aria-label="Worlds">
      <button className="wc-arrow" aria-label="Previous worlds" onClick={() => rowRef.current?.scrollBy({ left: -300, behavior: 'smooth' })}>‹</button>
      <div className="wc-row" ref={rowRef}>
        {WORLD_NAMES.map((name, w) => {
          const first = w * 10 + 1;
          const locked = first > user.currentLevel;
          const done = Array.from({ length: 10 }, (_, i) => prog[first + i]).filter((p) => p?.completed).length;
          return (
            <button key={name} role="tab" aria-selected={w === open} aria-label={`${name}, ${done} of 10 levels${locked ? ', locked' : ''}`} className={`wc ${w === open ? 'on' : ''} ${locked ? 'locked' : ''}`} onClick={() => { audio.play('click'); setChapter(Math.floor(w / 5)); setOpen(w); }}>
              <span className="forest-mini" data-world={artOfWorld(w)}><ForestArt /></span>
              <span className="wc-name">{name}</span>
              <span className="wc-foot">{locked ? '🔒' : '⭐'} {done} / 10</span>
            </button>
          );
        })}
      </div>
      <button className="wc-arrow" aria-label="Next worlds" onClick={() => rowRef.current?.scrollBy({ left: 300, behavior: 'smooth' })}>›</button>
    </div>
    <div className="worlds">
      {WORLD_NAMES.slice(chapter * 5, chapter * 5 + 5).map((name, i) => {
        const w = chapter * 5 + i;
        const first = w * 10 + 1;
        const isOpen = w === open;
        const done = Array.from({ length: 10 }, (_, i) => prog[first + i]).filter((p) => p?.completed).length;
        const pts = isOpen ? OPEN : CLOSED;
        return (
          <section key={name} className={`isle ${isOpen ? 'open' : ''}`} data-world={artOfWorld(w)}>
            <div className="isle-rock" />
            <IslandArt world={artOfWorld(w)} />
            {isOpen && <IslandArt world={artOfWorld(w)} />}
            <button className="isle-sign" onClick={() => { audio.play('click'); setOpen(w); }} aria-expanded={isOpen}>
              <b>{w + 1}. {name}</b>
              <span>⭐ {done} / 10 · {getLevel(first).difficulty}</span>
            </button>
            <svg className="isle-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={line(pts)} /></svg>
            {isOpen ? pts.map((pt, i) => node(first + i, pt, true)) : [node(first, pts[0], false), node(first + 9, pts[1], false)]}
            {!isOpen && <button className="isle-hit" onClick={() => { audio.play('click'); setOpen(w); }} aria-label={`Open ${name}`} />}
          </section>
        );
      })}
    </div>
    <details className="card records">
      <summary>{WORLD_NAMES[open]} records</summary>
      <div className="list table">
        <div className="list-row head">{['Level', 'Difficulty', 'Status', 'Stars', 'Best score', 'Best moves'].map((h) => <span key={h}>{h}</span>)}</div>
        {Array.from({ length: 10 }, (_, i) => open * 10 + 1 + i).map((id) => {
          const p = prog[id];
          return (
            <div key={id} className="list-row">
              <b>{id}</b><span>{getLevel(id).difficulty}</span><span>{p?.completed ? 'Completed' : id > user.currentLevel ? 'Locked' : 'Open'}</span>
              <span>{p?.stars ? '★'.repeat(p.stars) : '—'}</span><span>{p?.bestScore ? p.bestScore.toLocaleString() : '—'}</span><span>{p?.bestMoves || '—'}</span>
            </div>
          );
        })}
      </div>
    </details>
    {community.length > 0 && (
      <div className="card pad community">
        <b>Community levels</b>
        {community.map((c) => <Link key={c.id} className="btn btn-secondary btn-sm" to={`/custom/${c.id}`}>{c.name}</Link>)}
      </div>
    )}
    </div>
  );
}
