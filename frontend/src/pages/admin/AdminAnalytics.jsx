import { useState } from 'react';
import Icon from '../../components/admin/AdminIcons.jsx';
import { LineChart } from '../../components/admin/AdminCharts.jsx';
import { PageSkeleton, PageError, EmptyState, Delta } from '../../components/admin/AdminUI.jsx';
import {
  useAdminData, fmtNumber, fmtMinutes, downloadCsv,
} from '../../utils/adminUtils.js';

export default function AdminAnalytics() {
  const [range, setRange] = useState(30);
  const { data, loading, error, reload } = useAdminData(`/admin/analytics?range=${range}d`);

  if (!data && loading) return <PageSkeleton />;
  if (!data) return <PageError message={error} onRetry={reload} />;

  const { tiles, tasksCreatedVsCompleted, funnel, topCategories, demandByCity } = data;
  const funnelTop = funnel[0]?.count || 0;
  const categoryTop = topCategories[0]?.count || 0;

  const exportCsv = () => {
    downloadCsv(`hire-helper-analytics-${range}d.csv`, [
      ['Section', 'Name', 'Value', 'Extra'],
      ['Tile', 'Completion rate (%)', tiles.completionRate.value, ''],
      ['Tile', 'Avg minutes to first request', tiles.avgMinutesToFirstRequest.value, ''],
      ['Tile', 'Active jobseekers', tiles.activeJobseekers.value, ''],
      ...funnel.map((f) => ['Funnel', f.step, f.count, '']),
      ...topCategories.map((c) => ['Category', c.category, c.count, '']),
      ...demandByCity.map((c) => ['City', c.city, c.tasks, `${c.jobseekers} jobseekers`]),
    ]);
  };

  const tileCards = [
    {
      label: 'Completion rate',
      icon: 'check',
      value: `${tiles.completionRate.value}%`,
      delta: <Delta value={tiles.completionRate.delta} unit=" pts" />,
    },
    {
      label: 'Avg time to first request',
      icon: 'clock',
      value: fmtMinutes(tiles.avgMinutesToFirstRequest.value),
      delta: <Delta value={tiles.avgMinutesToFirstRequest.delta} invert />,
    },
    {
      label: 'Active jobseekers',
      icon: 'user',
      value: fmtNumber(tiles.activeJobseekers.value),
      delta: <Delta value={tiles.activeJobseekers.delta} />,
    },
  ];

  return (
    <div className={`ad-page${loading ? ' ad-loading-veil' : ''}`}>
      <div className="ad-toolbar">
        <div className="ad-segmented" role="tablist" aria-label="Date range">
          {[7, 30, 90].map((d) => (
            <button key={d} type="button" className={range === d ? 'active' : ''} onClick={() => setRange(d)}>
              {d} days
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={exportCsv}>
          <Icon name="download" size={14} /> Export CSV
        </button>
      </div>

      <div className="ad-kpis three">
        {tileCards.map((tile) => (
          <div key={tile.label} className="card ad-kpi">
            <div className="ad-kpi-icon"><Icon name={tile.icon} size={18} /></div>
            <div className="ad-kpi-label">{tile.label}</div>
            <div className="ad-kpi-value">{tile.value}</div>
            <div className="ad-kpi-foot">
              {tile.delta}
              vs previous {range} days
            </div>
          </div>
        ))}
      </div>

      <div className="ad-grid-wide">
        <div className="card ad-card">
          <div className="ad-card-head">
            <h3 className="ad-card-title"><Icon name="trend" size={18} /> Tasks created vs completed</h3>
          </div>
          <LineChart
            labels={tasksCreatedVsCompleted.labels}
            series={[
              { name: 'Created', color: 'var(--teal)', values: tasksCreatedVsCompleted.created },
              { name: 'Completed', color: 'var(--marigold)', values: tasksCreatedVsCompleted.completed },
            ]}
          />
        </div>

        <div className="card ad-card">
          <div className="ad-card-head">
            <h3 className="ad-card-title"><Icon name="user" size={18} /> Signup funnel</h3>
          </div>
          <div className="ad-bars">
            {funnel.map((step) => (
              <div key={step.step}>
                <div className="ad-bar-row-top">
                  <span>{step.step}</span>
                  <b>{fmtNumber(step.count)}</b>
                </div>
                <div className="ad-bar-track">
                  <div className="ad-bar-fill" style={{ width: `${funnelTop ? (step.count / funnelTop) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="ad-sub" style={{ marginTop: 14 }}>People who signed up in this date range.</p>
        </div>
      </div>

      <div className="ad-grid-2">
        <div className="card ad-card">
          <div className="ad-card-head">
            <h3 className="ad-card-title"><Icon name="tag" size={18} /> Top categories</h3>
          </div>
          {topCategories.length === 0 ? (
            <EmptyState icon="tag" text="No tasks posted in this range." />
          ) : (
            <div className="ad-bars">
              {topCategories.map((cat) => (
                <div key={cat.category}>
                  <div className="ad-bar-row-top">
                    <span>{cat.category}</span>
                    <b>{fmtNumber(cat.count)}</b>
                  </div>
                  <div className="ad-bar-track">
                    <div className="ad-bar-fill" style={{ width: `${categoryTop ? (cat.count / categoryTop) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card ad-card">
          <div className="ad-card-head">
            <h3 className="ad-card-title"><Icon name="pin" size={18} /> Demand by city</h3>
          </div>
          {demandByCity.length === 0 ? (
            <EmptyState icon="pin" text="No locations recorded yet." />
          ) : (
            <div className="ad-table-wrap" tabIndex={0} role="region" aria-label="Analytics breakdown table">
              <table className="ad-table">
                <thead>
                  <tr>
                    <th>City</th>
                    <th>Tasks</th>
                    <th>Jobseekers</th>
                  </tr>
                </thead>
                <tbody>
                  {demandByCity.map((row) => (
                    <tr key={row.city}>
                      <td>{row.city}</td>
                      <td className="ad-mono">{fmtNumber(row.tasks)}</td>
                      <td className="ad-mono">{fmtNumber(row.jobseekers)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
