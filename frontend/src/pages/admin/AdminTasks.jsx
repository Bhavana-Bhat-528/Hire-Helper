import { useEffect, useState } from 'react';
import Badge from '../../components/common/Badge/Badge.jsx';
import Icon from '../../components/admin/AdminIcons.jsx';
import {
  PageSkeleton, PageError, EmptyState, Tabs, Pagination, ConfirmDialog, useToast,
} from '../../components/admin/AdminUI.jsx';
import api from '../../utils/api.js';
import {
  useAdminData, useUrlFilters, useDebouncedValue, fmtDate, fmtMoney, CATEGORIES,
} from '../../utils/adminUtils.js';

export default function AdminTasks() {
  const { get, update } = useUrlFilters();
  const view = get('view', 'tasks') === 'requests' ? 'requests' : 'tasks';
  const status = get('status');
  const category = get('category');
  const page = Number(get('page', '1')) || 1;
  const urlSearch = get('search');

  const [searchInput, setSearchInput] = useState(urlSearch);
  const debounced = useDebouncedValue(searchInput);
  const [dialog, setDialog] = useState(null); // { type: 'close' | 'remove', task }
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const { toast, showToast } = useToast();

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    if (debounced !== urlSearch) update({ search: debounced, page: '' });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = new URLSearchParams({ page: String(page), limit: '10' });
  if (status) query.set('status', status);
  if (urlSearch) query.set('search', urlSearch);
  if (view === 'tasks' && category) query.set('category', category);

  const { data, loading, error, reload } = useAdminData(
    `/admin/${view === 'tasks' ? 'tasks' : 'requests'}?${query}`
  );

  const counts = data?.counts || {};
  const tabItems = view === 'tasks'
    ? [
        { key: '', label: 'All', count: counts.all },
        { key: 'Open', label: 'Open', count: counts.Open },
        { key: 'In Progress', label: 'In Progress', count: counts['In Progress'] },
        { key: 'Completed', label: 'Completed', count: counts.Completed },
        { key: 'Closed', label: 'Closed', count: counts.Closed },
      ]
    : [
        { key: '', label: 'All', count: counts.all },
        { key: 'pending', label: 'Pending', count: counts.pending },
        { key: 'accepted', label: 'Accepted', count: counts.accepted },
        { key: 'rejected', label: 'Rejected', count: counts.rejected },
      ];

  const confirmDialog = async (reason) => {
    const id = dialog.task._id || dialog.task.id;
    setBusy(true);
    setDialogError('');
    try {
      if (dialog.type === 'close') {
        await api.patch(`/admin/tasks/${id}/close`, { reason });
        showToast('Task closed.');
      } else {
        await api.delete(`/admin/tasks/${id}`, { reason });
        showToast('Task removed.');
      }
      setDialog(null);
      reload();
    } catch (err) {
      setDialogError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // While switching between Tasks and Requests, the old list is for the other view
  const rows = data ? (view === 'tasks' ? data.tasks : data.requests) : null;
  if (!rows && loading) return <PageSkeleton />;
  if (!rows) return <PageError message={error} onRetry={reload} />;

  return (
    <div className="ad-page">
      <div className="ad-toolbar">
        <div className="ad-segmented" role="tablist" aria-label="Tasks or requests">
          <button
            type="button"
            className={view === 'tasks' ? 'active' : ''}
            onClick={() => update({ view: '', status: '', category: '', page: '' })}
          >
            <Icon name="clipboard" size={15} /> Tasks
          </button>
          <button
            type="button"
            className={view === 'requests' ? 'active' : ''}
            onClick={() => update({ view: 'requests', status: '', category: '', page: '' })}
          >
            <Icon name="message" size={15} /> Requests
          </button>
        </div>
        <div className="ad-search-field">
          <Icon name="search" size={15} />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={view === 'tasks' ? 'Search tasks' : 'Search task or applicant'}
            aria-label="Search"
          />
        </div>
      </div>

      <div className="ad-toolbar">
        <Tabs items={tabItems} active={status} onChange={(key) => update({ status: key, page: '' })} />
        {view === 'tasks' && (
          <select
            value={category}
            onChange={(e) => update({ category: e.target.value, page: '' })}
            aria-label="Category"
          >
            <option value="">Category: All</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </div>

      <div className={`card ad-card${loading ? ' ad-loading-veil' : ''}`}>
        {rows.length === 0 ? (
          <EmptyState icon="clipboard" text={view === 'tasks' ? 'No tasks match these filters.' : 'No requests match these filters.'} />
        ) : (
          <div className="ad-table-wrap" tabIndex={0} role="region" aria-label="Tasks management table">
            {view === 'tasks' ? (
              <table className="ad-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Posted by</th>
                    <th>Assigned to</th>
                    <th>Budget</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((task) => (
                    <tr key={task._id || task.id}>
                      <td>
                        <strong>{task.title}</strong>
                        <span className="ad-sub">{task.category}</span>
                      </td>
                      <td>{task.postedBy?.name || '-'}</td>
                      <td>{task.assignedTo?.name || '-'}</td>
                      <td className="ad-mono">{fmtMoney(task.budget)}</td>
                      <td><Badge status={task.status} /></td>
                      <td>
                        <div className="ad-row-actions">
                          {(task.status === 'Open' || task.status === 'In Progress') && (
                            <button
                              type="button"
                              className="ad-row-btn"
                              onClick={() => { setDialogError(''); setDialog({ type: 'close', task }); }}
                            >
                              <Icon name="x" size={13} /> Close
                            </button>
                          )}
                          <button
                            type="button"
                            className="ad-row-btn danger"
                            onClick={() => { setDialogError(''); setDialog({ type: 'remove', task }); }}
                          >
                            <Icon name="trash" size={13} /> Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="ad-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Applicant</th>
                    <th>Proposed price</th>
                    <th>Cover message</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((request) => (
                    <tr key={request._id || request.id}>
                      <td><strong>{request.task?.title || 'Deleted task'}</strong></td>
                      <td>{request.applicant?.name || '-'}</td>
                      <td className="ad-mono">{fmtMoney(request.proposedPrice)}</td>
                      <td><div className="ad-ellipsis">{request.coverMessage || '-'}</div></td>
                      <td><Badge status={request.status} /></td>
                      <td className="ad-mono">{fmtDate(request.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
        <Pagination
          page={data.page}
          pages={data.pages}
          total={data.total}
          onChange={(p) => update({ page: p === 1 ? '' : p })}
        />
      </div>

      {dialog && (
        <ConfirmDialog
          title={dialog.type === 'close' ? 'Close this task?' : 'Remove this task?'}
          text={
            dialog.type === 'close'
              ? 'It stays in the list as Closed, and no one can apply to it any more.'
              : "The listing will be deleted. This can't be undone."
          }
          icon={dialog.type === 'close' ? 'x' : 'trash'}
          confirmLabel={dialog.type === 'close' ? 'Close task' : 'Remove'}
          danger={dialog.type === 'remove'}
          reasonRequired={dialog.type === 'remove'}
          busy={busy}
          error={dialogError}
          onConfirm={confirmDialog}
          onCancel={() => setDialog(null)}
        />
      )}

      {toast}
    </div>
  );
}
