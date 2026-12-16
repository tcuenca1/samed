import { useState, type ChangeEvent } from 'react';
import type { Errors } from '../lib/forms';

type El = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function useForm<T extends Record<string, string>>(initial: T) {
  const [raw, setRaw] = useState(initial);
  const [errs, setErrs] = useState<Errors>({});
  const bind = (k: keyof T & string) => ({
    value: raw[k],
    onChange: (e: ChangeEvent<El>) => setRaw((r) => ({ ...r, [k]: e.target.value })),
  });
  return { raw, errs, setErrs, bind, reset: () => { setRaw(initial); setErrs({}); } };
}
