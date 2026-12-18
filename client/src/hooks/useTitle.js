import { useEffect } from 'react';
import { GAME_NAME } from '../config/gameConfig';

export function useTitle(page) {
  useEffect(() => {
    document.title = page ? `${page} · ${GAME_NAME}` : GAME_NAME;
  }, [page]);
}
