import { FlaskConical } from 'lucide-react';
import { IS_DEMO } from '../config';
import { useAuth } from '../context/AuthContext';

// Shown on every screen of the demo site, never on the real one.
export default function DemoBanner({ admin }) {
  const { user } = useAuth();
  if (!IS_DEMO) return null;
  const label = admin || user?.role === 'admin' ? 'DEMO ADMIN – Sample Data Only' : 'DEMO – Sample Data Only';
  return (
    <div role="status" className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-amber-700/30 bg-amber-100 px-3 h-[30px] text-center text-xs font-bold tracking-wide text-amber-900">
      <FlaskConical size={14} className="shrink-0" />
      <span>{label}</span>
      <span className="hidden font-medium sm:inline">· Nothing here is real and the data resets every few hours</span>
    </div>
  );
}
