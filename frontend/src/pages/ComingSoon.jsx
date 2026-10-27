import './ComingSoon.css';

/**
 * ComingSoon — minimal placeholder for pages not yet implemented.
 * Shows the page name so navigation and URL are valid but clearly marks
 * the content as under construction.
 */
export default function ComingSoon({ pageName = 'This page' }) {
  return (
    <div className="coming-soon">
      <div className="coming-soon-icon" aria-hidden="true">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
      </div>
      <h2 className="coming-soon-title">{pageName}</h2>
      <p className="coming-soon-sub">
        This section is coming soon.
        <br />
        Our team is building it — check back shortly.
      </p>
      <span className="coming-soon-badge">Under Construction</span>
    </div>
  );
}
