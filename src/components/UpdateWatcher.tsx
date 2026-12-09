import { useEffect } from 'react';
import { useToast } from './Toast';

const CHECK_MS = 10 * 60_000;

/** Nazwa pliku aplikacji (z hashem) – po każdym wdrożeniu inna. W trybie deweloperskim brak. */
const currentBuild = () => document.querySelector<HTMLScriptElement>('script[src*="assets/index-"]')?.src.match(/index-[^/]+\.js/)?.[0];

async function latestBuild(): Promise<string | undefined> {
  const res = await fetch(`./?v=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return undefined;
  return (await res.text()).match(/assets\/(index-[^"']+\.js)/)?.[1];
}

const typing = () => {
  const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && !!el.value;
};

/**
 * Telefon potrafi trzymać starą wersję aplikacji w pamięci (zwłaszcza zainstalowaną na ekranie początkowym).
 * Po powrocie do aplikacji sprawdzamy, czy jest nowa wersja, i od razu ją wczytujemy – dane są w urządzeniu, nic nie ginie.
 * W trakcie pracy tylko spokojna informacja z przyciskiem.
 */
export function UpdateWatcher() {
  const toast = useToast();
  useEffect(() => {
    const mine = currentBuild();
    if (!mine) return;
    let offered = false;
    const check = async (onReturn: boolean) => {
      try {
        const latest = await latestBuild();
        if (!latest || latest === mine) return;
        if (onReturn && !typing()) window.location.reload();
        else if (!offered) {
          offered = true;
          toast({ text: 'Jest nowa wersja aplikacji.', actionLabel: 'Odśwież', onAction: () => window.location.reload(), duration: 30000 });
        }
      } catch {
        // brak sieci – sprawdzimy następnym razem
      }
    };
    const onVisible = () => document.visibilityState === 'visible' && void check(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    const id = window.setInterval(() => document.visibilityState === 'visible' && void check(false), CHECK_MS);
    void check(true);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
      window.clearInterval(id);
    };
  }, [toast]);
  return null;
}
