import { useEffect, useState, useCallback, useRef } from 'react';
import { compose } from './validators.js';

// Runs an async loader and tracks loading / error / data. Re-runs when deps change or reload() is called.
export function useFetch(loader, deps = []) {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [tick, setTick] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  useEffect(() => {
    let live = true;
    setState(s => ({ ...s, loading: true, error: '' }));
    loaderRef.current()
      .then(data => live && setState({ loading: false, error: '', data }))
      .catch(e => live && setState({ loading: false, error: e.message || 'Something went wrong.', data: null }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: useCallback(() => setTick(t => t + 1), []) };
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

// Form state with real-time validation: errors are recomputed on every change, shown once a field was touched.
export function useForm(initial, rules = {}) {
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});
  const errors = {};
  Object.keys(rules).forEach(k => {
    const rule = Array.isArray(rules[k]) ? compose(...rules[k]) : rules[k];
    const msg = rule(values[k], values);
    if (msg) errors[k] = msg;
  });
  return {
    values, errors, touched,
    valid: Object.keys(errors).length === 0,
    visibleError: k => (touched[k] ? errors[k] : ''),
    bind: k => ({
      name: k, value: values[k] ?? '',
      onChange: e => setValues(v => ({ ...v, [k]: e.target.value })),
      onBlur: () => setTouched(t => ({ ...t, [k]: true })),
      error: touched[k] ? errors[k] : ''
    }),
    touchAll: () => setTouched(Object.fromEntries(Object.keys(rules).map(k => [k, true]))),
    reset: () => { setValues(initial); setTouched({}); },
    setValues
  };
}
