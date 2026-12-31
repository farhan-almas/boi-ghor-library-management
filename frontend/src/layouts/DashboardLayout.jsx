import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';
import DemoBanner from '../components/DemoBanner';

export default function DashboardLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#d9d5cc]">
      <DemoBanner />
      <div className="flex">
        <Sidebar />
        <main className="min-w-0 flex-1 pb-20 md:pb-0">
          <div className="page-shell">
            {children}
          </div>
        </main>
        <MobileNav />
      </div>
    </div>
  );
}
