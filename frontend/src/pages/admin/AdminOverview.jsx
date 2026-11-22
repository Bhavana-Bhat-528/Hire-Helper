import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Avatar from '../../components/common/Avatar/Avatar.jsx';
import Icon from '../../components/admin/AdminIcons.jsx';
import { Sparkline, LineChart, Donut } from '../../components/admin/AdminCharts.jsx';
import { PageSkeleton, PageError, Delta, RolePill } from '../../components/admin/AdminUI.jsx';

import { useAuth } from '../../context/AuthContext.jsx';
import {
    useAdminData, fmtNumber, relativeTime, initialsOf,
} from '../../utils/adminUtils.js';

function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
}

const STATUS_COLORS = {
    Open: 'var(--teal)',
    'In Progress': 'var(--marigold)',
    Completed: '#7AA8A1',
    Closed: '#B9AD94',
};

export default function AdminOverview() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [range, setRange] = useState(30);
    const { data, loading, error, reload } = useAdminData(`/admin/stats?range=${range}d`);

    if (!data && loading) return <PageSkeleton />;
    if (!data) return <PageError message={error} onRetry={reload} />;

    const { kpis, signups, tasksByStatus, attention, recentSignups } = data;

    const kpiCards = [
        { key: 'totalUsers', label: 'Total users', icon: 'user', color: 'var(--teal)', to: '/admin/users' },
        { key: 'openTasks', label: 'Open tasks', icon: 'clipboard', color: 'var(--teal)', to: '/admin/tasks?status=Open' },
        { key: 'pendingRequests', label: 'Pending requests', icon: 'message', color: 'var(--marigold)', to: '/admin/tasks?view=requests'},
    { key: 'completedThisMonth', label: 'Completed this month', icon: 'check', color: 'var(--teal)', to: '/admin/tasks?status=Completed'}
  ];
    const attentionRows = [
        {
            icon: 'user',
            title: 'Unverified accounts older than 7 days',
            sub: 'People who signed up but never confirmed their email',
            count: attention.unverifiedOld,
            to: '/admin/users?tab=unverified',
        },
        {
            icon: 'clipboard',
            title: 'Open tasks with no requests for 7+ days',
            sub: 'Posted a week ago and nobody has applied',
            count: attention.staleOpenTasks,
            to: '/admin/tasks?status=Open',
        },
        {
            icon: 'message',
            title: 'Pending requests older than 3 days',
            sub: 'Waiting for the requester to respond',
            count: attention.pendingOldRequests,
            to: '/admin/tasks?view=requests&status=pending',
        },
    ];

    const segments = Object.keys(STATUS_COLORS).map((label) => ({
        label,
        value: tasksByStatus[label] || 0,
        color: STATUS_COLORS[label],
    }));

    return (
        <div className={`ad-page${loading ? ' ad-loading-veil' : ''}`}>
            <div className="ad-toolbar">
                <div className="ad-greeting">
                    <h2>{getGreeting()}, {user?.name?.split(' ')[0] || 'Admin'}</h2>
                    <p>
                        {new Date().toLocaleDateString('en-US', {
                            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                        })}
                    </p>
                </div>
                <select value={range} onChange={(e) => setRange(Number(e.target.value))} aria-label="Date range">
                    <option value={7}>Last 7 days</option>
                    <option value={30}>Last 30 days</option>
                    <option value={90}>Last 90 days</option>
                </select>
            </div>

            {/* KPI cards */}
            <div className="ad-kpis">
                {kpiCards.map((card) => {
                    const kpi = kpis[card.key];
                    return (
                        <button key={card.key} type="button" className="card ad-kpi" onClick={() => navigate(card.to)}>
                            <div className="ad-kpi-icon"><Icon name={card.icon} size={18} /></div>
                            <div className="ad-kpi-label">{card.label}</div>
                            <div className="ad-kpi-value">{fmtNumber(kpi.value)}</div>
                            <div className="ad-kpi-foot">
                                <Delta value={kpi.delta} />
                                vs previous {range} days
                            </div>
                            <Sparkline values={kpi.series} color={card.color} />
                        </button>
                    );
                })}
            </div>

            {/* Charts */}
            <div className="ad-grid-wide">
                <div className="card ad-card">
                    <div className="ad-card-head">
                        <h3 className="ad-card-title"><Icon name="trend" size={18} /> Signups over time</h3>
                    </div>
                    <LineChart
                        labels={signups.labels}
                        series={[
                            { name: 'Jobseekers', color: 'var(--teal)', values: signups.jobseekers },
                            { name: 'Businesses', color: 'var(--marigold)', values: signups.businesses },
                        ]}
                    />
                </div>
                <div className="card ad-card">
                    <div className="ad-card-head">
                        <h3 className="ad-card-title"><Icon name="clipboard" size={18} /> Tasks by status</h3>
                    </div>
                    <div className="ad-donut-wrap">
                        <Donut segments={segments} total={tasksByStatus.total} />
                        <ul className="ad-donut-legend">
                            {segments.map((seg) => (
                                <li key={seg.label}>
                                    <button type="button" onClick={() => navigate(`/admin/tasks?status=${encodeURIComponent(seg.label)}`)}>
                                        <i style={{ background: seg.color }} />
                                        {seg.label}
                                        <b>{fmtNumber(seg.value)}</b>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>

            {/* Needs attention + recent signups */}
            <div className="ad-grid-2">
                <div className="card ad-card">
                    <div className="ad-card-head">
                        <h3 className="ad-card-title"><Icon name="alert" size={18} /> Needs your attention</h3>
                    </div>
                    <ul className="ad-list">
                        {attentionRows.map((row) => (
                            <li key={row.title} className="ad-list-item">
                                <div className={`ad-tile${row.count > 0 ? ' danger' : ''}`}><Icon name={row.icon} size={18} /></div>
                                <div className="ad-list-main">
                                    <strong>{row.title}</strong>
                                    <span>{row.sub}</span>
                                </div>
                                <span className={`ad-count${row.count === 0 ? ' zero' : ''}`}>{row.count}</span>
                                <button type="button" className="ad-link-btn" onClick={() => navigate(row.to)}>
                                    Review <Icon name="arrow" size={12} />
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="card ad-card">
                    <div className="ad-card-head">
                        <h3 className="ad-card-title"><Icon name="user" size={18} /> Recent signups</h3>
                        <button type="button" className="ad-link-btn" onClick={() => navigate('/admin/users')}>
                            View all
                        </button>
                    </div>
                    {recentSignups.length === 0 ? (
                        <p className="ad-sub">No signups yet.</p>
                    ) : (
                        <ul className="ad-list">
                            {recentSignups.map((person) => (
                                <li key={person._id || person.id} className="ad-list-item">
                                    <Avatar initials={initialsOf(person.name)} src={person.avatarUrl} size={36} />
                                    <div className="ad-list-main">
                                        <strong>{person.name}</strong>
                                        <span>{person.email}</span>
                                    </div>
                                    <RolePill role={person.role} />
                                    <span className="ad-mono">{relativeTime(person.createdAt)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
}
