import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Clock3, AlertTriangle, Info } from 'lucide-react';
import { api } from '../services/api';
import { formatDate } from '../utils/format';

export default function TopNav({ title }) {
  const navigate = useNavigate();
  const [reminders, setReminders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    api.get('/reservations/reminders').then(setReminders).catch(() => setReminders([]));
    api.get('/notifications').then(setNotifications).catch(() => setNotifications([]));
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const unread = notifications.filter((n) => !n.is_read).length;
  const badge = unread + reminders.length;

  const toggle = () => {
    setOpen((value) => !value);
    // Seen once opened; the highlight stays until the panel closes.
    if (!open && unread) api.put('/notifications/read').catch(() => {});
  };
  const closeAndMark = () => { setOpen(false); setNotifications((list) => list.map((n) => ({ ...n, is_read: 1 }))); };
  const go = (link) => { closeAndMark(); if (link?.startsWith('/')) navigate(link); };

  return (
    <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">
          <img src="/boi-ghor-logo.png" alt="BOI GHOR" className="h-6 w-6 rounded-md object-cover shadow-sm" />
          Boi Ghor
        </p>
        <h1 className="page-title text-2xl font-bold text-slate-900 md:text-3xl">{title}</h1>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative" ref={box}>
          <button type="button" aria-label={`Notifications${badge ? `, ${badge} new` : ''}`} aria-expanded={open} onClick={open ? closeAndMark : toggle} className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-brand-200 hover:text-brand-700">
            <Bell size={17} />
            {badge > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{badge}</span>}
          </button>
          {open && (
            <div className="absolute right-0 z-30 mt-2 max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
              <p className="mb-2 font-semibold text-gray-800">Notifications</p>
              {reminders.length === 0 && notifications.length === 0 && <p className="py-4 text-center text-xs text-gray-500">You are all caught up.</p>}
              {reminders.map((reminder) => (
                <div key={`${reminder.type}-${reminder.issue_id}`} className="mb-2 flex gap-2 rounded-xl bg-brand-50 p-2.5">
                  {reminder.type === 'overdue' ? <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-600" /> : <Clock3 size={16} className="mt-0.5 shrink-0 text-amber-600" />}
                  <div>
                    <p className="text-xs font-semibold text-gray-800">{reminder.type === 'overdue' ? 'Overdue' : reminder.type === 'reservation_ready' ? 'Reserved copy ready' : `Due in ${reminder.days_remaining} day${Number(reminder.days_remaining) === 1 ? '' : 's'}`}</p>
                    <p className="text-xs text-gray-600">{reminder.title}</p>
                    <p className="mt-0.5 text-[11px] text-gray-400">{reminder.type === 'reservation_ready' ? 'Visit the book page to issue it.' : `Return by ${formatDate(reminder.due_date)}`}</p>
                  </div>
                </div>
              ))}
              {notifications.map((n) => (
                <button key={n.notification_id} type="button" onClick={() => go(n.link)} className={`mb-2 flex w-full gap-2 rounded-xl p-2.5 text-left last:mb-0 ${n.is_read ? 'bg-white' : 'bg-brand-50 ring-1 ring-brand-200'}`}>
                  <Info size={16} className="mt-0.5 shrink-0 text-brand-600" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-800">{n.title}</p>
                    <p className="text-xs text-gray-600">{n.body}</p>
                    <p className="mt-0.5 text-[11px] text-gray-400">{formatDate(n.created_at)}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
