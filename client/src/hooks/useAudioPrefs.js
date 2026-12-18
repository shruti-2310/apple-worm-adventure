import { useEffect, useState } from 'react';
import * as audio from '../game/audio';

export function useAudioPrefs() {
  const [p, setP] = useState(audio.getPrefs());
  useEffect(() => audio.subscribe(() => setP(audio.getPrefs())), []);
  return p;
}
