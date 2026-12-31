import { CheckCircle2, X } from 'lucide-react';

// Success and error messages in the app's existing style.
export default function Notice({ error, message, onClose }) {
  const text = error || message;
  if (!text) return null;
  return (
    <div role={error ? 'alert' : 'status'} className={`${error ? 'notice-error' : 'notice-success'} flex items-start gap-2`}>
      {!error && <CheckCircle2 size={16} className="mt-0.5 shrink-0" />}
      <span className="flex-1">{text}</span>
      {onClose && <button type="button" aria-label="Dismiss" onClick={onClose} className="shrink-0 opacity-60 hover:opacity-100"><X size={15} /></button>}
    </div>
  );
}
