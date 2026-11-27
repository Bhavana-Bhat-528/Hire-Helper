import { Link } from 'react-router-dom';

const JOB_SEEKER_BENEFITS = [
  'Create a professional worker profile with bio and rates',
  'Showcase verified skills, experience, and portfolio work',
  'Explore available job opportunities in your preferred categories',
  'Receive and manage direct service requests from requesters',
  'Control your availability status and notification preferences',
  'Track active applications and request statuses in real time',
];

export default function ForJobSeekersSection() {
  return (
    <section id="for-job-seekers" className="lh-section lh-section-alt">
      <div className="lh-container lh-seeker-grid">
        <div className="lh-seeker-copy">
          <span className="lh-eyebrow">For Skilled Workers</span>
          <h2>Your Skills Deserve Better Opportunities.</h2>
          <p className="lh-seeker-lead">
            Showcase your expertise, discover relevant work opportunities, manage incoming requests
            and grow your professional network with HireHelper.
          </p>

          <ul className="lh-benefit-list">
            {JOB_SEEKER_BENEFITS.map((benefit) => (
              <li key={benefit}>
                <span className="lh-check-badge" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="lh-seeker-actions">
            <Link to="/signup?role=jobseeker" className="lh-btn lh-btn-primary lh-btn-lg">
              Join as a Job Seeker
            </Link>
          </div>
        </div>

        <div className="lh-seeker-panel" aria-hidden="true">
          <div className="lh-portal-preview">
            <div className="lh-portal-bar">
              <span />
              <span />
              <span />
            </div>
            <div className="lh-portal-body">
              <div className="lh-portal-header">
                <div className="lh-portal-avatar">JD</div>
                <div>
                  <strong>Worker Portal</strong>
                  <span>Available for new requests</span>
                </div>
                <span className="lh-pill-active">Active</span>
              </div>
              <div className="lh-portal-rows">
                <div className="lh-portal-row">
                  <span>Preferred Categories</span>
                  <strong>Plumbing, Home Repair</strong>
                </div>
                <div className="lh-portal-row">
                  <span>Incoming Invitations</span>
                  <strong>Accept or Decline</strong>
                </div>
                <div className="lh-portal-row">
                  <span>Profile Visibility</span>
                  <strong>Public Discovery</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

