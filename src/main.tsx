import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './store/StoreContext';
import { ToastProvider } from './components/Toast';
import { SyncProvider } from './sync/SyncContext';
import './styles.css';
import { applyTheme, getTheme, watchSystemTheme } from './lib/theme';

applyTheme(getTheme());
watchSystemTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <SyncProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </SyncProvider>
    </StoreProvider>
  </StrictMode>,
);
