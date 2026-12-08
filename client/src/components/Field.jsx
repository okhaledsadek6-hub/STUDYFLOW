import { useId } from 'react';

// Labelled input/select/textarea with an accessible, live-updating error message.
export default function Field({ label, error, as = 'input', children, hint, ...props }) {
  const id = useId();
  const errId = `${id}-err`;
  const Tag = as;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? errId : undefined} {...props}>{children}</Tag>
      {hint && !error && <small className="hint">{hint}</small>}
      <small id={errId} className="field-error" role={error ? 'alert' : undefined}>{error || ''}</small>
    </div>
  );
}
