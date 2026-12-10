import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react';

/** Pole tekstowe, które rośnie razem z treścią – także w Safari i Firefoksie (bez field-sizing). */
export function AutoTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return <textarea ref={ref} {...props} />;
}
