import { useState } from 'react';

type Errors<T> = { [K in keyof T]?: string };

/** Small controlled-form helper: values, errors, validate-on-blur and validate-on-submit. */
export function useForm<T extends Record<string, string | boolean>>(initial: T, validate: (v: T) => Errors<T>) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<Errors<T>>({});

  const setValue = <K extends keyof T>(key: K, value: T[K]) => {
    setValues((p) => ({ ...p, [key]: value }));
    setErrors((p) => ({ ...p, [key]: undefined }));
  };

  const blur = (key: keyof T) => {
    if (!values[key]) return; // don't nag about untouched empty fields
    setErrors((p) => ({ ...p, [key]: validate(values)[key] }));
  };

  /** Returns true when the form is valid; otherwise shows all errors. */
  const submit = (): boolean => {
    const e = validate(values);
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  return { values, errors, setValue, blur, submit, setErrors };
}
