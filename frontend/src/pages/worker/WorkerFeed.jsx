import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './WorkerFeed.css';
import AppIcon from '../../components/common/AppIcon.jsx';
import Avatar from '../../components/common/Avatar/Avatar.jsx';
import ApplyModal from './WorkerFeedApplyModal.jsx';
import api from '../../utils/api.js';

// ── Development Preview Mode ─────────────────────────────────────────────────
const PREVIEW_MODE =
  import.meta.env.DEV &&
  import.meta.env.VITE_WORKER_PREVIEW === 'true';

const CATEGORIES = ['Plumbing', 'Electrical', 'Cleaning', 'Tutoring', 'Delivery', 'Design', 'Other'];

// ── Preview fixtures ─────────────────────────────────────────────────────────
function _future(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

const PREVIEW_JOBS = [
  {
    _id: 'pjob-1', id: 'pjob-1',
    title: 'Kitchen Sink Drain Pipe Leak Repair',
    description: 'Under-sink pipe has developed a persistent drip. Requires inspection and PVC connector replacement. Shut-off valve already accessible. Work should take no more than 2 hours.',
    category: 'Plumbing', budget: 1200, location: 'Koramangala, Bengaluru',
    deadline: _future(5), status: 'Open', imageUrl: '',
    createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
    postedBy: { name: 'Priya Sharma', avatarUrl: '' },
    myApplicationStatus: null,
  },
  {
    _id: 'pjob-2', id: 'pjob-2',
    title: 'Ceiling Fan Installation × 2 Rooms',
    description: 'New ceiling fans to be installed in two bedrooms. Wiring already present. Need a licensed electrician. Approximate time: 3 hours.',
    category: 'Electrical', budget: 1800, location: 'Indiranagar, Bengaluru',
    deadline: _future(3), status: 'Open', imageUrl: '',
    createdAt: new Date(Date.now() - 6 * 3600000).toISOString(),
    postedBy: { name: 'Rahul Mehta', avatarUrl: '' },
    myApplicationStatus: 'pending',
  },
  {
    _id: 'pjob-3', id: 'pjob-3',
    title: 'Full Apartment Deep Clean — 3 BHK',
    description: 'Moving out of a 3 BHK apartment. Need thorough deep cleaning including kitchen, bathrooms, windows interior, and floors. Supplies provided.',
    category: 'Cleaning', budget: 2500, location: 'Whitefield, Bengaluru',
    deadline: _future(7), status: 'Open', imageUrl: '',
    createdAt: new Date(Date.now() - 24 * 3600000).toISOString(),
    postedBy: { name: 'Anika Verma', avatarUrl: '' },
    myApplicationStatus: null,
  },
  {
    _id: 'pjob-4', id: 'pjob-4',
    title: 'Mathematics & Physics Home Tutoring (Grade 11)',
    description: 'Looking for an experienced tutor for Grade 11 PCM. 4 sessions per week, 2 hours each. Please mention relevant board (CBSE/ISC) experience.',
    category: 'Tutoring', budget: 8000, location: 'HSR Layout, Bengaluru',
    deadline: _future(14), status: 'Open', imageUrl: '',
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    postedBy: { name: 'Sunita Patel', avatarUrl: '' },
    myApplicationStatus: null,
  },
  {
    _id: 'pjob-5', id: 'pjob-5',
    title: 'Grocery Delivery — Jayanagar to Marathahalli',
    description: 'Weekly grocery delivery from D-Mart Jayanagar to Marathahalli. Approx 12 kg. Two-wheeler is fine. Weekly recurring.',
    category: 'Delivery', budget: 300, location: 'Marathahalli, Bengaluru',
    deadline: _future(2), status: 'Open', imageUrl: '',
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    postedBy: { name: 'Vikram Nair', avatarUrl: '' },
    myApplicationStatus: null,
  },
  {
    _id: 'pjob-6', id: 'pjob-6',
    title: 'Logo & Brand Identity Design for Startup',
    description: 'Early-stage food-tech startup looking for a modern, minimal logo set (logo, favicon, business card template). Deliver in AI + PNG formats.',
    category: 'Design', budget: 5000, location: 'Remote / Anywhere',
    deadline: _future(10), status: 'Open', imageUrl: '',
    createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    postedBy: { name: 'Meena Krishnan', avatarUrl: '' },
    myApplicationStatus: null,
  },
];

const PREVIEW_APPLICATIONS = PREVIEW_JOBS
  .filter((j) => j.myApplicationStatus)
  .map((j) => ({
    _id: `papp-${j._id}`,
    status: j.myApplicationStatus,
    proposedPrice: j.budget,
    createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
    task: j,
  }));

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtBudget(n) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function relTime(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function initials(name) {
  if (!name) return '?';
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

function useDebounce(val, delay) {
  const [debounced, setDebounced] = useState(val);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(val), delay);
    return () => clearTimeout(id);
  }, [val, delay]);
  return debounced;
}

// ── Skeleton ─────────────────────────────────────────────────────────────────

function FeedSkeleton() {
  return (
    <div className="wf-skeleton-grid" aria-busy="true" aria-label="Loading jobs…">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="wf-skel-card" />
      ))}
    </div>
  );
}

// ── Job Card ─────────────────────────────────────────────────────────────────

function JobCard({ job, onApply, onViewDetail }) {
  const applied = job.myApplicationStatus;
  return (
    <article className="wf-card">
      {job.imageUrl ? (
        <img className="wf-card-img" src={job.imageUrl} alt={job.title} loading="lazy" />
      ) : (
        <div className="wf-card-img-placeholder" aria-hidden="true">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="7" width="20" height="14" rx="2" />
            <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
          </svg>
        </div>
      )}

      <div className="wf-card-body">
        {/* Requester row */}
        <div className="wf-card-requester">
          <Avatar initials={initials(job.postedBy?.name)} src={job.postedBy?.avatarUrl} size={30} />
          <span className="wf-req-name">{job.postedBy?.name || 'Requester'}</span>
          <span className="wf-req-date">{relTime(job.createdAt)}</span>
        </div>

        {/* Badges */}
        <div className="wf-card-badges">
          <span className="wf-badge wf-badge-cat">{job.category}</span>
          {applied
            ? <span className="wf-badge wf-badge-applied">Applied</span>
            : <span className="wf-badge wf-badge-open">Open</span>
          }
          {job.location && (
            <span className="wf-badge-location">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              {job.location}
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="wf-card-title">{job.title}</h3>

        {/* Description */}
        <p className="wf-card-desc">{job.description}</p>

        {/* Budget + deadline */}
        <div className="wf-card-meta">
          <div className="wf-meta-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
            <span className="wf-budget-value">{fmtBudget(job.budget)}</span>
          </div>
          <div className="wf-meta-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>Due <strong>{fmtDate(job.deadline)}</strong></span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="wf-card-actions">
        {applied ? (
          <button className="wf-btn-applied" disabled aria-label="Already applied">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Applied
          </button>
        ) : (
          <button className="wf-btn-primary" onClick={() => onApply(job)} id={`apply-btn-${job._id}`}>
            Apply Now
          </button>
        )}
        <button className="wf-btn-secondary" onClick={() => onViewDetail(job._id || job.id)} id={`detail-btn-${job._id}`}>
          View Details
        </button>
      </div>
    </article>
  );
}

// ── My Applications Tab ───────────────────────────────────────────────────────

function MyApplications() {
  const [apps, setApps] = useState(null);
  const [loading, setLoad] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (PREVIEW_MODE) {
      setApps(PREVIEW_APPLICATIONS);
      setLoad(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const data = await api.get('/worker/applications');
        if (active) setApps(data.applications || []);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load applications.');
      } finally {
        if (active) setLoad(false);
      }
    })();
    return () => { active = false; };
  }, []);

  if (loading) return <FeedSkeleton />;

  if (error) return (
    <div className="wf-empty" role="alert">
      <div className="wf-empty-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <h3>Unable to load applications</h3>
      <p>{error}</p>
    </div>
  );

  if (!apps || apps.length === 0) return (
    <div className="wf-empty" role="status">
      <div className="wf-empty-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
        </svg>
      </div>
      <h3>No applications yet</h3>
      <p>Browse available jobs and submit your first application.</p>
    </div>
  );

  return (
    <div className="wf-apps-list">
      {apps.map((app) => {
        const task = app.task || {};
        return (
          <div key={app._id} className="wf-app-card">
            <div className="wf-app-info">
              <p className="wf-app-task-title">{task.title || 'Untitled Job'}</p>
              <div className="wf-app-meta">
                <span>{task.category}</span>
                <span>Offered: {fmtBudget(app.proposedPrice)}</span>
                <span>Applied {relTime(app.createdAt)}</span>
                {task.location && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <AppIcon name="location" size={12} />
                    <span>{task.location}</span>
                  </span>
                )}
              </div>
            </div>
            <span className={`wf-app-status ${app.status}`}>
              {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
            </span>
            {task._id && (
              <button
                className="wf-btn-secondary"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => navigate(`/worker/jobs/${task._id}`)}
              >
                View Job
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Main Explore Jobs Page ────────────────────────────────────────────────────

export default function WorkerFeed() {
  const navigate = useNavigate();

  // Tab: 'browse' | 'applications'
  const [tab, setTab] = useState('browse');

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [minBudget, setMin] = useState('');
  const [maxBudget, setMax] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 350);
  const debouncedLocation = useDebounce(location, 350);
  const debouncedMin = useDebounce(minBudget, 400);
  const debouncedMax = useDebounce(maxBudget, 400);

  // Data
  const [jobs, setJobs] = useState(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Apply modal
  const [applyTarget, setApplyTarget] = useState(null);

  // Toast
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const requestSeqRef = useRef(0);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 5000);
  }, []);

  // ── Load jobs ──────────────────────────────────────────────────────────────
  const loadJobs = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    if (PREVIEW_MODE) {
      // Filter preview data client-side
      let filtered = [...PREVIEW_JOBS];
      if (category) filtered = filtered.filter((j) => j.category === category);
      if (debouncedLocation) filtered = filtered.filter((j) => j.location.toLowerCase().includes(debouncedLocation.toLowerCase()));
      if (debouncedSearch) filtered = filtered.filter((j) =>
        j.title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        j.description.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        j.category.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        j.location.toLowerCase().includes(debouncedSearch.toLowerCase())
      );
      if (debouncedMin) filtered = filtered.filter((j) => j.budget >= Number(debouncedMin));
      if (debouncedMax) filtered = filtered.filter((j) => j.budget <= Number(debouncedMax));

      const sortFns = {
        newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
        oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
        budget_high: (a, b) => b.budget - a.budget,
        budget_low: (a, b) => a.budget - b.budget,
        deadline_soon: (a, b) => new Date(a.deadline) - new Date(b.deadline),
      };
      filtered.sort(sortFns[sort] || sortFns.newest);

      setJobs(filtered);
      setTotal(filtered.length);
      setPages(1);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ sort, page, limit: 12 });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (category) params.set('category', category);
      if (debouncedLocation) params.set('location', debouncedLocation);
      if (debouncedMin) params.set('minBudget', debouncedMin);
      if (debouncedMax) params.set('maxBudget', debouncedMax);

      const data = await api.get(`/worker/jobs?${params}`);
      if (seq !== requestSeqRef.current) return;
      setJobs(data.jobs || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setError(err.message || 'Failed to load jobs.');
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, category, debouncedLocation, debouncedMin, debouncedMax, sort, page]);

  useEffect(() => { if (tab === 'browse') loadJobs(); }, [loadJobs, tab]);

  // Reset page when filters change
  useEffect(() => { setPage(1); }, [debouncedSearch, category, debouncedLocation, debouncedMin, debouncedMax, sort]);

  // ── Apply success ──────────────────────────────────────────────────────────
  const handleApplySuccess = useCallback((job, price, isPreview) => {
    setApplyTarget(null);
    const msg = isPreview
      ? `[Preview] Application for "${job.title}" simulated — not saved to database.`
      : `Application submitted! Waiting for ${job.postedBy?.name || 'the requester'} to review your offer of ${fmtBudget(price)}.`;
    showToast(msg);

    // Optimistically update the applied status in the feed
    setJobs((prev) =>
      prev
        ? prev.map((j) =>
          (j._id || j.id) === (job._id || job.id)
            ? { ...j, myApplicationStatus: 'pending' }
            : j
        )
        : prev
    );
  }, [showToast]);

  const clearFilters = () => {
    setSearch(''); setCategory(''); setLocation('');
    setMin(''); setMax(''); setSort('newest'); setPage(1);
  };

  const hasFilters = search || category || location || minBudget || maxBudget || sort !== 'newest';

  return (
    <div className="wf-root">
      {/* Dev Preview Banner */}
      {PREVIEW_MODE && (
        <div className="wd-preview-banner" role="status" aria-label="Development preview mode">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <strong>Development Preview Enabled</strong> — The page is showing static demo jobs only for UI testing.
          Set <code>VITE_WORKER_PREVIEW=false</code> in <code>frontend/.env.local</code> and restart Vite to connect to MongoDB.
        </div>
      )}

      {/* Page header */}
      <div className="wf-page-header">
        <div>
          <h1 className="wf-page-title">Explore Jobs</h1>
          <p className="wf-page-sub">Discover new opportunities and find work that matches your skills.</p>
        </div>
        {tab === 'browse' && total > 0 && (
          <span className="wf-job-count-badge" aria-live="polite">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            {total} Available Job{total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="wf-tabs" role="tablist">
        <button
          role="tab"
          className={`wf-tab-btn${tab === 'browse' ? ' active' : ''}`}
          onClick={() => setTab('browse')}
          aria-selected={tab === 'browse'}
          id="tab-browse"
        >
          Browse Jobs
        </button>
        <button
          role="tab"
          className={`wf-tab-btn${tab === 'applications' ? ' active' : ''}`}
          onClick={() => setTab('applications')}
          aria-selected={tab === 'applications'}
          id="tab-applications"
        >
          My Applications
        </button>
      </div>

      {/* ── Browse tab ── */}
      {tab === 'browse' && (
        <>
          {/* Search + sort */}
          <div className="wf-search-row">
            <div className="wf-search-wrap">
              <svg className="wf-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                id="wf-search"
                type="search"
                className="wf-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search jobs by title, skill, or location…"
                aria-label="Search jobs"
              />
            </div>
            <select
              className="wf-sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort jobs"
              id="wf-sort"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="budget_high">Highest Budget</option>
              <option value="budget_low">Lowest Budget</option>
              <option value="deadline_soon">Deadline Soonest</option>
            </select>
          </div>

          {/* Category filters */}
          <div className="wf-cat-row" role="group" aria-label="Filter by category">
            <button
              className={`wf-cat-btn${category === '' ? ' active' : ''}`}
              onClick={() => setCategory('')}
              aria-pressed={category === ''}
            >All Jobs</button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`wf-cat-btn${category === cat ? ' active' : ''}`}
                onClick={() => setCategory(cat === category ? '' : cat)}
                aria-pressed={category === cat}
              >{cat}</button>
            ))}
          </div>

          {/* Advanced filters */}
          <div className="wf-filter-row">
            <span className="wf-filter-label">Location:</span>
            <input
              id="wf-location"
              type="text"
              className="wf-filter-input"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City or area…"
              aria-label="Filter by location"
            />
            <span className="wf-filter-label">Budget (₹):</span>
            <input
              id="wf-min-budget"
              type="number"
              className="wf-filter-input"
              style={{ width: 100 }}
              value={minBudget}
              onChange={(e) => setMin(e.target.value)}
              placeholder="Min"
              aria-label="Minimum budget"
              min="0"
            />
            <span className="wf-filter-label">to</span>
            <input
              id="wf-max-budget"
              type="number"
              className="wf-filter-input"
              style={{ width: 100 }}
              value={maxBudget}
              onChange={(e) => setMax(e.target.value)}
              placeholder="Max"
              aria-label="Maximum budget"
              min="0"
            />
            {hasFilters && (
              <button className="wf-filter-clear-btn" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>

          {/* Content */}
          {loading ? (
            <FeedSkeleton />
          ) : error ? (
            <div className="wf-empty" role="alert">
              <div className="wf-empty-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <h3>Unable to load jobs</h3>
              <p>{error}</p>
              <button className="wf-btn-primary" onClick={loadJobs}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                </svg>
                Retry
              </button>
            </div>
          ) : !jobs || jobs.length === 0 ? (
            <div className="wf-empty" role="status">
              <div className="wf-empty-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
              <h3>No jobs found</h3>
              <p>
                {hasFilters
                  ? 'No jobs match your current filters. Try adjusting your search.'
                  : 'No active jobs available at the moment. Check back later for new opportunities.'}
              </p>
              {hasFilters && (
                <button className="wf-btn-secondary" onClick={clearFilters}>Clear filters</button>
              )}
            </div>
          ) : (
            <div className="wf-grid" role="feed" aria-label="Available jobs">
              {jobs.map((job) => (
                <JobCard
                  key={job._id || job.id}
                  job={job}
                  onApply={setApplyTarget}
                  onViewDetail={(id) => navigate(`/worker/jobs/${id}`)}
                />
              ))}
            </div>
          )}

          {/* Pagination (real mode only) */}
          {!PREVIEW_MODE && pages > 1 && (
            <nav className="wf-pagination" aria-label="Page navigation">
              <button
                className="wf-page-btn"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                aria-label="Previous page"
              >‹</button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  className={`wf-page-btn${p === page ? ' active' : ''}`}
                  onClick={() => setPage(p)}
                  aria-label={`Page ${p}`}
                  aria-current={p === page ? 'page' : undefined}
                >{p}</button>
              ))}
              <button
                className="wf-page-btn"
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                disabled={page === pages}
                aria-label="Next page"
              >›</button>
            </nav>
          )}
        </>
      )}

      {/* ── My Applications tab ── */}
      {tab === 'applications' && <MyApplications />}

      {/* Apply modal */}
      {applyTarget && (
        <ApplyModal
          job={applyTarget}
          onClose={() => setApplyTarget(null)}
          onSuccess={handleApplySuccess}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="wf-toast" role="status" aria-live="polite">
          <svg className="wf-toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {toast}
        </div>
      )}

      {/* Spinner keyframe (used inside Apply button) */}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
