import { useEffect, useState } from 'react';
import Avatar from '../../components/common/Avatar/Avatar.jsx';
import Icon from '../../components/admin/AdminIcons.jsx';

import {
  PageSkeleton, PageError, EmptyState, Tabs, Pagination, ConfirmDialog, RolePill, useToast,
} from '../../components/admin/AdminUI.jsx';

import api from '../../utils/api.js';

import {
  useAdminData, useUrlFilters, useDebouncedValue, fmtDate, fmtDateTime, initialsOf,
} from '../../utils/adminUtils.js';

const ACTION_LABELS = {
  SUSPENDED_USER: 'Suspended',
  REACTIVATED_USER: 'Reactivated',
  VERIFIED_USER: 'Verified email',
  DELETED_USER: 'Deleted',
};

export default function AdminUsers() {
  const { get, update } = useUrlFilters();
  const tab = get('tab', 'all');
  const page = Number(get('page', '1')) || 1;
  const urlSearch = get('search');
  const [searchInput, setSearchInput] = useState(urlSearch);
  const debounced = useDebouncedValue(searchInput);
  const [selectedId, setSelectedId] = useState(null);
  const [dialog, setDialog] = useState(null); // { type: 'suspend' | 'delete', user }
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const { toast, showToast } = useToast();

  // Keep the box in step with the URL (the header search sets ?search=)
  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    if (debounced !== urlSearch) update({ search: debounced, page: '' });
  }, [debounced]); 

  // eslint-disable-line react-hooks/exhaustive-deps
  const query = new URLSearchParams({ tab, page: String(page), limit: '10' });
  if (urlSearch) query.set('search', urlSearch);
  const list = useAdminData(`/admin/users?${query}`);
  const detail = useAdminData(selectedId ? `/admin/users/${selectedId}` : null);
  const counts = list.data?.counts || {};
  const tabItems = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'jobseeker', label: 'Jobseekers', count: counts.jobseeker },
    { key: 'business', label: 'Businesses', count: counts.business },
    { key: 'unverified', label: 'Unverified', count: counts.unverified },
    { key: 'suspended', label: 'Suspended', count: counts.suspended },
  ];

  const refresh = () => {
    list.reload();
    detail.reload();
  };

  // Verify and Reactivate need no reason, so they run straight away
  const quickAction = async (path, message) => {
    try {
      await api.patch(path, {});
      showToast(message);
      refresh();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const confirmDialog = async (reason) => {
    setBusy(true);
    setDialogError('');
    try {
      if (dialog.type === 'suspend') {
        await api.patch(`/admin/users/${dialog.user._id || dialog.user.id}/suspend`, { reason });
        showToast('User suspended.');
      } else {
        await api.delete(`/admin/users/${dialog.user._id || dialog.user.id}`, { reason });
        showToast('User deleted.');
        setSelectedId(null);
      }
      setDialog(null);
      refresh();
    } catch (error) {
      setDialogError(error.message);
    } finally {
      setBusy(false);
    }
  };

  if (!list.data && list.loading) return <PageSkeleton />;
  if (!list.data) return <PageError message={list.error} onRetry={list.reload} />;
  const users = list.data.users;
  const idOf = (u) => u._id || u.id;

  // Ignore the previous user's data while a new one is loading
  const person = detail.data?.user && idOf(detail.data.user) === selectedId ? detail.data.user : null;
  return (
    <div className="ad-page">
      <Tabs items={tabItems} active={tab} onChange={(key) => update({ tab: key, page: '' })} />
      <div className="ad-toolbar">
        <div className="ad-search-field">
          <Icon name="search" size={15} />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name or email"
            aria-label="Search users"
          />
        </div>
      </div>

      <div className={`ad-split${selectedId ? ' open' : ''}`}>
        <div className={`card ad-card${list.loading ? ' ad-loading-veil' : ''}`}>
          {users.length === 0 ? (
            <EmptyState text="No users match these filters." />
          ) : (
            <div className="ad-table-wrap" tabIndex={0} role="region" aria-label="Users management table">
              <table className="ad-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Verified</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>

                  {users.map((u) => (
                    <tr
                      key={idOf(u)}
                      className={`clickable${selectedId === idOf(u) ? ' selected' : ''}`}
                      onClick={() => setSelectedId(idOf(u))}
                    >
                      <td>
                        <div className="ad-cell-user">
                          <Avatar initials={initialsOf(u.name)} src={u.avatarUrl} size={34} />
                          <div>
                            <strong>{u.name}</strong>
                            <span>{u.email}</span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <RolePill role={u.role} />
                        {u.isSuspended && <span className="ad-pill ad-pill-bad" style={{ marginLeft: 6 }}>Suspended</span>}
                      </td>
                      <td><span className={`ad-dot${u.isVerified ? '' : ' no'}`}>{u.isVerified ? 'Yes' : 'No'}</span></td>
                      <td className="ad-mono">{fmtDate(u.createdAt)}</td>
                    </tr>

                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={list.data.page}
            pages={list.data.pages}
            total={list.data.total}
            onChange={(p) => update({ page: p === 1 ? '' : p })}
          />
        </div>

        {selectedId && (
          <aside className="card ad-drawer" aria-label="User details">
            <button type="button" className="ad-drawer-close" onClick={() => setSelectedId(null)} aria-label="Close details">
              <Icon name="x" size={18} />
            </button>
            {!person && detail.loading && <p className="ad-sub">Loading...</p>}
            {!person && detail.error && <PageError message={detail.error} onRetry={detail.reload} />}
            {person && (
              <>
                <div className="ad-drawer-profile">
                  <Avatar initials={initialsOf(person.name)} src={person.avatarUrl} size={52} />
                  <div>
                    <h3>{person.name}</h3>
                    <p>{person.email}</p>
                    <div className="ad-drawer-pills">
                      <RolePill role={person.role} />
                      {person.isSuspended && <span className="ad-pill ad-pill-bad">Suspended</span>}
                    </div>
                  </div>
                </div>
                {person.isSuspended && (
                  <p className="ad-drawer-note">
                    Suspended {fmtDate(person.suspendedAt)}. Reason: {person.suspendedReason || 'not recorded'}
                  </p>
                )}
                <div className="ad-stat-grid">
                  <div><small>Tasks posted</small><b>{detail.data.stats.tasksPosted}</b></div>
                  <div><small>Requests made</small><b>{detail.data.stats.requestsMade}</b></div>
                  <div><small>Verified</small><b>{person.isVerified ? 'Yes' : 'No'}</b></div>
                  <div><small>Joined</small><b style={{ fontSize: 15 }}>{fmtDate(person.createdAt)}</b></div>
                </div>
                <div className="ad-drawer-actions">
                  {!person.isVerified && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => quickAction(`/admin/users/${selectedId}/verify`, 'Email marked as verified.')}
                    >
                      <Icon name="tick" size={14} /> Verify
                    </button>
                  )}

                  {person.isSuspended ? (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => quickAction(`/admin/users/${selectedId}/reactivate`, 'User reactivated.')}
                    >
                      <Icon name="user" size={14} /> Reactivate
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => { setDialogError(''); setDialog({ type: 'suspend', user: person }); }}
                    >
                      <Icon name="ban" size={14} /> Suspend
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    onClick={() => { setDialogError(''); setDialog({ type: 'delete', user: person }); }}
                  >
                    <Icon name="trash" size={14} /> Delete
                  </button>
                </div>

                <div className="ad-subtitle">Recent activity</div>
                {detail.data.recentActivity.length === 0 ? (
                  <p className="ad-sub">No admin actions yet.</p>
                ) : (
                  <ul className="ad-mini-log">
                    {detail.data.recentActivity.map((log) => (
                      <li key={log._id || log.id}>
                        {ACTION_LABELS[log.action] || log.action}
                        {log.details ? `: ${log.details}` : ''}
                        <span>{fmtDateTime(log.createdAt)} by {log.adminName}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </aside>
        )}
      </div>
      
      {dialog && (
        <ConfirmDialog
          title={dialog.type === 'suspend' ? `Suspend ${dialog.user.name}?` : `Delete ${dialog.user.name}?`}
          text={
            dialog.type === 'suspend'
              ? 'They will be signed out and cannot sign in until you reactivate them.'
              : 'This removes the account along with their tasks, requests and notifications. It cannot be undone.'
          }
          icon={dialog.type === 'suspend' ? 'ban' : 'trash'}
          confirmLabel={dialog.type === 'suspend' ? 'Suspend user' : 'Delete user'}
          reasonRequired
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
