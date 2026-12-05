import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from 'react';
import type { AppData } from '../data/types';
import { loadData, saveData } from '../data/storage';
import { demoData } from '../data/demo';
import { reducer, type Action } from './reducer';

interface Store {
  state: AppData;
  dispatch: Dispatch<Action>;
}

const StoreCtx = createContext<Store | null>(null);

function init(): AppData {
  return loadData() ?? demoData();
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, init);

  useEffect(() => {
    saveData(state);
  }, [state]);

  return <StoreCtx.Provider value={{ state, dispatch }}>{children}</StoreCtx.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreCtx);
  if (!s) throw new Error('useStore musi być użyty wewnątrz StoreProvider');
  return s;
}
