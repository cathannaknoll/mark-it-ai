import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getHealth, type Health } from './api';

const HealthContext = createContext<Health & { loaded: boolean }>({ live: false, research: false, accounts: false, billing: false, loaded: false });

/** What the server says is actually connected. The UI only enables what is real. */
export function HealthProvider({ children }: { children: ReactNode }) {
  const [h, setH] = useState<Health & { loaded: boolean }>({ live: false, research: false, accounts: false, billing: false, loaded: false });
  useEffect(() => {
    getHealth().then((x) => setH({ ...x, loaded: true }));
  }, []);
  return <HealthContext.Provider value={h}>{children}</HealthContext.Provider>;
}
export const useHealth = () => useContext(HealthContext);
