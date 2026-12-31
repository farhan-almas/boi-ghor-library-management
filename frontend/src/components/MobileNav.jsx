import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutGrid, Library, Compass, BookMarked, Menu, X, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { linksFor } from './navLinks';

const main = [
  { to: '/', label: 'Home', icon: LayoutGrid, end: true },
  { to: '/books', label: 'Books', icon: Library },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/issued', label: 'Loans', icon: BookMarked },
];

export default function MobileNav() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname, location.search]);

  const item = ({ isActive }) => `flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition ${isActive ? 'text-brand-700' : 'text-slate-500'}`;

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 md:hidden" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="All pages" onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl border-t border-[#b8b1a5] bg-[#f7f4ed] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="text-xs capitalize text-slate-500">{user?.role}</p>
              </div>
              <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-500"><X size={18} /></button>
            </div>
            <nav className="grid grid-cols-2 gap-2">
              {linksFor(user?.role).map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium ${isActive ? 'bg-brand-700 text-white' : 'bg-white text-slate-700'}`}>
                  <Icon size={16} />{label}
                </NavLink>
              ))}
              {user?.role === 'admin' && (
                <NavLink to="/admin" className="col-span-2 flex items-center gap-2 rounded-xl bg-gray-800 px-3 py-3 text-sm font-medium text-white"><ShieldCheck size={16} />Admin Panel</NavLink>
              )}
            </nav>
            <button type="button" onClick={logout} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm font-medium text-red-600"><LogOut size={16} />Logout</button>
          </div>
        </div>
      )}
      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[#b8b1a5] bg-[#f7f4ed]/95 px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur md:hidden">
        {main.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={item}><Icon size={18} /><span>{label}</span></NavLink>
        ))}
        <button type="button" aria-label="More pages" onClick={() => setOpen(true)} className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold text-slate-500"><Menu size={18} /><span>More</span></button>
      </nav>
    </>
  );
}
