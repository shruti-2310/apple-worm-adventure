import { useId } from 'react';
import { GAME_NAME } from '../config/gameConfig';

export function AppleIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 42" aria-hidden="true">
      <path d="M20 12C12 6 3 11 4 22s9 19 16 16c7 3 15-5 16-16S28 6 20 12Z" fill="#e8332a" stroke="#9c1b14" strokeWidth="1.5" />
      <ellipse cx="12" cy="19" rx="3.5" ry="6" fill="#fff" opacity=".45" transform="rotate(25 12 19)" />
      <path d="M20 12q0-6 3-9" stroke="#6b3f16" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M22 8q7-8 13-4-5 8-13 4Z" fill="#58b52c" />
    </svg>
  );
}

export function Portal({ className = '' }) {
  const id = `arch${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 120 140" className={`portal-art ${className}`} aria-hidden="true">
      <defs><radialGradient id={id}><stop offset="0" stopColor="#fff" /><stop offset=".35" className="glow-a" /><stop offset="1" className="glow-b" /></radialGradient></defs>
      <ellipse cx="60" cy="132" rx="56" ry="8" fill="#000" opacity=".25" />
      <path d="M8 134V62a52 52 0 01104 0v72H90V64a30 30 0 00-60 0v70Z" fill="#9a9c86" stroke="#55584a" strokeWidth="3" />
      <path d="M8 100H30M90 100h22M8 72h23M89 72h23M20 36l18 16M100 36L82 52M60 10v24" stroke="#55584a" strokeWidth="2.5" />
      <path d="M30 134V64a30 30 0 0160 0v70Z" fill={`url(#${id})`} />
      <path d="M60 100c-14-2-18-24 0-28 20-4 30 20 16 34-18 16-46 0-40-26" stroke="#e6f4ff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".85" />
      <path d="M6 128q10-20 26-6-6 14-26 6ZM114 128q-10-20-26-6 6 14 26 6Z" fill="#4f9f2c" />
    </svg>
  );
}

export function GameLogo() {
  const words = GAME_NAME.toUpperCase().split(' ');
  const last = words.length > 1 ? words.pop() : null;
  return (
    <span className="game-logo">
      <span>{words.join(' ')}</span>
      {last && <span>{last}</span>}
    </span>
  );
}
