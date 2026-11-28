import { useEffect, useState } from 'react';
import api from '../../utils/api.js';

export default function StatsSection() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let ignore = false;

    async function loadStats() {
      try {
        const data = await api.get('/public/stats');
        if (!ignore && data?.success && data?.stats) {
          setStats(data.stats);
        }
      } catch {
        // Fall back gracefully to descriptive highlights without fabricating numbers
      }
    }

    loadStats();
    return () => {
      ignore = true;
    };
  }, []);

  const items = [
    {
      label: 'Skilled Professionals',
      value: typeof stats?.skilledProfessionals === 'number' ? stats.skilledProfessionals.toLocaleString() : 'Active',
      detail: 'Registered workers showcasing verified skills and service areas.',
    },
    {
      label: 'Open Service Requests',
      value: typeof stats?.servicesAvailable === 'number' ? stats.servicesAvailable.toLocaleString() : '7 Categories',
      detail: 'Everyday tasks across plumbing, electrical, cleaning, and more.',
    },
    {
      label: 'Connections Made',
      value: typeof stats?.successfulConnections === 'number' ? stats.successfulConnections.toLocaleString() : 'Direct',
      detail: 'Accepted invitations and completed service requests on HireHelper.',
    },
    {
      label: 'Growing Community',
      value: typeof stats?.growingCommunity === 'number' ? stats.growingCommunity.toLocaleString() : 'Two-Sided',
      detail: 'Requesters and skilled workers collaborating in dedicated portals.',
    },
  ];

  return (
    <section className="lh-stats" aria-label="Platform highlights">
      <div className="lh-container">
        <div className="lh-stats-grid">
          {items.map((item) => (
            <div key={item.label} className="lh-stat-card">
              <strong className="lh-stat-value">{item.value}</strong>
              <span className="lh-stat-label">{item.label}</span>
              <p className="lh-stat-detail">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

