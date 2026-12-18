import { GAME_NAME } from '../config/gameConfig';

export default function LoadingScreen({ text = 'Loading…', children }) {
  return (
    <div className="loading-screen">
      <div className="loading-worm" aria-hidden="true"><i /><i /><i /><b /></div>
      <h1 className="logo-text">{GAME_NAME}</h1>
      <p className="muted">{text}</p>
      {children}
    </div>
  );
}
