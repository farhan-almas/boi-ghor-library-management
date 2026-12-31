import { useEffect, useState } from 'react';
import { EmptyState, Loading, StatusBadge } from '../../components/Common';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

export default function QueuesTab({ flash }) {
  const [queues, setQueues] = useState(null);
  useEffect(() => { api.get('/reservations/admin/queues').then(setQueues).catch((e) => flash.fail(e.message)); }, []);
  if (!queues) return <Loading />;
  return (
    <div className="card overflow-x-auto p-5">
      <div className="mb-4"><h2 className="font-semibold text-gray-800">Reservation waiting lines</h2><p className="mt-1 text-xs text-gray-500">See who is waiting for each unavailable book. Returning a book automatically marks the first queued borrower as ready.</p></div>
      {queues.length === 0 ? <EmptyState message="No active reservation queues." /> : (
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="border-b text-left text-xs text-gray-400"><th className="p-3">Book</th><th className="p-3">Position</th><th className="p-3">Borrower</th><th className="p-3">Email</th><th className="p-3">Status</th><th className="p-3">Reserved</th></tr></thead>
          <tbody>
            {queues.map((q) => (
              <tr key={q.reservation_id} className="border-b border-slate-100">
                <td className="p-3 font-medium text-gray-800">{q.title}<span className="ml-2 text-xs text-gray-400">{q.available_copies} available</span></td>
                <td className="p-3 font-semibold text-brand-700">#{q.status === 'ready' ? 'Ready' : q.queue_position}</td>
                <td className="p-3">{q.user_name}</td><td className="p-3 text-gray-500">{q.email}</td>
                <td className="p-3"><StatusBadge status={q.status === 'ready' ? 'Ready' : 'Queued'} /></td>
                <td className="p-3 text-gray-500">{formatDate(q.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
