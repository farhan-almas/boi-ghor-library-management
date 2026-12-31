import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ConfirmContext = createContext(() => Promise.resolve(false));

// const confirm = useConfirm(); if (await confirm({ title, message, confirmLabel, danger })) { ... }
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const button = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => setDialog({ ...options, resolve })), []);
  const close = (answer) => { dialog.resolve(answer); setDialog(null); };

  useEffect(() => {
    if (!dialog) return undefined;
    button.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') { dialog.resolve(false); setDialog(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => close(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" onClick={(e) => e.stopPropagation()} className="card w-full max-w-sm p-6">
            <h2 id="confirm-title" className="page-title text-lg font-bold text-slate-900">{dialog.title || 'Are you sure?'}</h2>
            {dialog.message && <p className="mt-2 text-sm leading-relaxed text-slate-600">{dialog.message}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => close(false)}>Cancel</button>
              <button type="button" ref={button} onClick={() => close(true)}
                className={dialog.danger ? 'inline-flex items-center justify-center rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600' : 'btn-primary'}>
                {dialog.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
