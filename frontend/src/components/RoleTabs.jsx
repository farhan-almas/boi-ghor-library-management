// Student / Teacher switch used on the sign-in and sign-up pages.
export default function RoleTabs({ value, onChange }) {
  return (
    <div role="tablist" aria-label="Account type" className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-brand-100 p-1">
      {[['student', 'Student'], ['teacher', 'Teacher']].map(([key, label]) => (
        <button key={key} type="button" role="tab" aria-selected={value === key} onClick={() => onChange(key)}
          className={`rounded-lg py-2 text-sm font-semibold transition ${value === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}
