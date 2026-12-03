import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';
import { useStore } from 'zustand';

import { groupCheckIns } from '@/domain/checkins';
import type { LocalDate } from '@/domain/date/localDate';

import { today, type AppServices, type AppState, type AppStore } from './appStore';

interface StoreContextValue {
  store: AppStore;
  services: AppServices;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ store, services, children }: StoreContextValue & { children: ReactNode }) {
  const value = useMemo(() => ({ store, services }), [store, services]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function useStoreContext(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('StoreProvider is missing');
  return ctx;
}

export function useAppStore<T>(selector: (state: AppState) => T): T {
  return useStore(useStoreContext().store, selector);
}

export function useServices(): AppServices {
  return useStoreContext().services;
}

/** Check-in dates per habit id, rebuilt only when check-ins change. */
export function useDoneSets(): Map<string, Set<LocalDate>> {
  const checkIns = useAppStore((s) => s.checkIns);
  return useMemo(() => groupCheckIns(checkIns), [checkIns]);
}

const NO_DATES: ReadonlySet<LocalDate> = new Set();

export function useDoneSet(habitId: string): ReadonlySet<LocalDate> {
  return useDoneSets().get(habitId) ?? NO_DATES;
}

/** The current local date; updates across midnight and when the app returns to the foreground. */
export function useToday(): LocalDate {
  const { clock } = useServices();
  const [value, setValue] = useState(() => today(clock));
  useEffect(() => {
    const refresh = () => setValue(today(clock));
    const timer = setInterval(refresh, 60_000);
    const sub = RNAppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [clock]);
  return value;
}
