import { StatusBadge } from '../../components/Common';
import { formatDate } from '../../utils/format';

export const issueStatus = { active: 'Active', overdue: 'Overdue', returned: 'Returned' };

export function IssueMiniTable({ issues, empty = 'No issue records for this selection.', onReturn }) {
  if (!issues.length) return <p className="px-3 py-4 text-xs text-gray-500">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[680px] text-xs">
        <thead className="bg-slate-50 text-left text-gray-500">
          <tr><th className="p-3">Book</th><th className="p-3">Borrower</th><th className="p-3">Issued</th><th className="p-3">Return by</th><th className="p-3">Returned</th><th className="p-3">Status</th>{onReturn && <th className="p-3" />}</tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.issue_id} className="border-t border-slate-100">
              <td className="p-3 font-medium text-gray-800">{issue.title}</td>
              <td className="p-3">{issue.user_name}{issue.user_role === 'teacher' && <span className="ml-1 text-[10px] font-semibold uppercase text-gray-400">teacher</span>}</td>
              <td className="p-3">{formatDate(issue.issue_date)}</td>
              <td className="p-3 font-medium text-brand-700">{formatDate(issue.due_date)}</td>
              <td className="p-3">{formatDate(issue.return_date)}</td>
              <td className="p-3"><StatusBadge status={issueStatus[issue.status] || issue.status} /></td>
              {onReturn && <td className="p-3 text-right">{issue.status !== 'returned' && <button type="button" onClick={() => onReturn(issue)} className="btn-secondary px-3 py-1.5 text-xs">Mark returned</button>}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
