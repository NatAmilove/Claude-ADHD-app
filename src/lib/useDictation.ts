import { useEffect, useRef, useState } from 'react';

// Dyktowanie przez rozpoznawanie mowy wbudowane w przeglądarkę (Web Speech API).
// Bez nagrywania i zapisywania dźwięku po naszej stronie. Chrome przetwarza mowę na serwerach Google,
// Safari – Apple. Firefox tego nie ma, więc przycisk się wtedy nie pokazuje.

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

const ctor = (): RecognitionCtor | undefined => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const dictationSupported = () => !!ctor();

/** Dopisuje rozpoznany tekst (w trakcie mówienia także wersję roboczą). onError dostaje komunikat po polsku. */
export function useDictation(onText: (finalText: string, interim: string) => void, onError: (msg: string) => void) {
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const cb = useRef({ onText, onError });
  cb.current = { onText, onError };

  useEffect(() => () => rec.current?.abort(), []);

  const start = () => {
    const C = ctor();
    if (!C || rec.current) return;
    const r = new C();
    r.lang = 'pl-PL';
    r.interimResults = true;
    r.continuous = false; // Safari na iPhonie źle znosi tryb ciągły; jedna wypowiedź wystarczy.
    r.maxAlternatives = 1;
    let finalText = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      cb.current.onText(finalText, interim);
    };
    r.onerror = (e) => {
      const msg =
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? 'Brak dostępu do mikrofonu. Możesz go włączyć w ustawieniach przeglądarki.'
          : e.error === 'no-speech'
            ? 'Nic nie było słychać. Spróbuj jeszcze raz.'
            : e.error === 'network'
              ? 'Dyktowanie potrzebuje internetu.'
              : e.error === 'aborted'
                ? ''
                : 'Dyktowanie się nie udało. Spróbuj jeszcze raz.';
      if (msg) cb.current.onError(msg);
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      rec.current = null;
      cb.current.onError('Dyktowanie się nie udało. Spróbuj jeszcze raz.');
    }
  };

  const stop = () => rec.current?.stop();
  return { listening, start, stop, toggle: () => (rec.current ? stop() : start()) };
}
