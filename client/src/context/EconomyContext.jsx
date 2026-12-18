import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getEconomyConfig } from '../services/rewardService';

// Economy values come from GET /api/economy/config, so the business can change rewards without
// rebuilding the frontend. Components read them from here instead of hardcoding numbers.
const Ctx = createContext({ config: null, reload: () => {} });
export const useEconomy = () => useContext(Ctx);

export function EconomyProvider({ children }) {
  const [config, setConfig] = useState(null);
  const reload = useCallback(() => getEconomyConfig().then(setConfig).catch(() => {}), []);
  useEffect(() => {
    reload();
  }, [reload]);
  const value = useMemo(() => ({ config, reload }), [config, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
