import { useEffect, useState } from 'react';
import Icon from '../../components/admin/AdminIcons.jsx';
import {
  PageSkeleton, PageError, EmptyState, Tabs, Pagination,
} from '../../components/admin/AdminUI.jsx';
import { useAdminData, useUrlFilters, useDebouncedValue, fmtDateTime } from '../../utils/adminUtils.js';

const ACTIONS = {
  SUSPENDED_USER: { label: 'Suspended user', tone: 'bad', icon: 'ban' },
  REACTIVATED_USER: { label: 'Reactivated user', tone: '', icon: 'user' },
  VERIFIED_USER: { label: 'Verified user', tone: '', icon: 'tick' },
  DELETED_USER: { label: 'Deleted user', tone: 'bad', icon: 'trash' },
  CLOSED_TASK: { label: 'Closed task', tone: 'warn', icon: 'x' },
  REMOVED_TASK: { label: 'Removed task', tone: 'bad', icon: 'trash' },
  SENT_ANNOUNCEMENT: { label: 'Sent announcement', tone: 'warn', icon: 'send' },
};

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'user', label: 'Users' },
  { key: 'task', label: 'Tasks' },
  { key: 'announcement', label: 'Announcements' },
];

// "Last N days" -> a YYYY-MM-DD date to send as ?from=
function fromDate(days) {
  if (!days) return '';
  const d = new Date();
  d.setDate(d.getDate() - Number(days));
  return d.toISOString().slice(0, 10);
}

export default function AdminActivityLog() {
  const { get, update } = useUrlFilters();
  const type = get('type', 'all');
  const days = get('days');
  const page = Number(get('page', '1')) || 1;
  const urlSearch = get('search');

  const [searchInput, setSearchInput] = useState(urlSearch);
  const debounced = useDebouncedValue(searchInput);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    if (debounced !== urlSearch) update({ search: debounced, page: '' });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = new URLSearchParams({ type, page: String(page), limit: '15' });
  if (urlSearch) query.set('search', urlSearch);
  if (days) query.set('from', fromDate(days));

  const { data, loading, error, reload } = useAdminData(`/admin/audit-logs?${query}`);

  if (!data && loading) return <PageSkeleton />;
  if (!data) return <PageError message={error} onRetry={reload} />;

  return (
    <div className="ad-page">
      <Tabs items={TABS} active={type} onChange={(key) => update({ type: key, page: '' })} />

      <div className="ad-toolbar">
        <div className="ad-search-field">
          <Icon name="search" size={15} />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search actions"
            aria-label="Search the activity log"
          />
        </div>
        <select value={days} onChange={(e) => update({ days: e.target.value, page: '' })} aria-label="Date range">
          <option value="">Date range: Any time</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </select>
      </div>

      <div className={`card ad-card${loading ? ' ad-loading-veil' : ''}`}>
        {data.logs.length === 0 ? (
          <EmptyState icon="pulse" text="No admin actions match these filters." />
        ) : (
          <div className="ad-table-wrap" tabIndex={0} role="region" aria-label="Activity log table">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Admin</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((log) => {
                  const meta = ACTIONS[log.action] || { label: log.action, tone: '', icon: 'pulse' };
                  return (
                    <tr key={log._id || log.id}>
                      <td className="ad-mono">{fmtDateTime(log.createdAt)}</td>
                      <td>{log.adminName || '-'}</td>
                      <td>
                        <span className="ad-action-cell">
                          <span className={`ad-action-icon ${meta.tone}`}><Icon name={meta.icon} size={14} /></span>
                          {meta.label}
                        </span>
                      </td>
                      <td><strong>{log.targetLabel || '-'}</strong></td>
                      <td><div className="ad-ellipsis">{log.details || '-'}</div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={data.page}
          pages={data.pages}
          total={data.total}
          onChange={(p) => update({ page: p === 1 ? '' : p })}
        />
      </div>
    </div>
  );
}
