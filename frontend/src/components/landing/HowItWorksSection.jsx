import { useState } from 'react';

const REQUESTER_STEPS = [
  {
    step: '01',
    title: 'Create an Account',
    description: 'Register as a Service Requester and verify your email to access the marketplace.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <line x1="20" y1="8" x2="20" y2="14" />
        <line x1="23" y1="11" x2="17" y2="11" />
      </svg>
    ),
  },
  {
    step: '02',
    title: 'Find a Professional',
    description: 'Browse skilled workers by category or location and inspect their profiles and rates.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
  {
    step: '03',
    title: 'Send a Request',
    description: 'Submit a new service request with your budget, location, and preferred deadline.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="22" y1="2" x2="11" y2="13" />
        <polygon points="22 2 15 22 11 13 2 9 22 2" />
      </svg>
    ),
  },
  {
    step: '04',
    title: 'Get Connected',
    description: 'Receive real-time notifications as workers respond and track your request to completion.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
  },
];

const WORKER_STEPS = [
  {
    step: '01',
    title: 'Register & Build Profile',
    description: 'Sign up as a Job Seeker, add your skills, experience, service areas, and portfolio.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    step: '02',
    title: 'Explore Job Feed',
    description: 'Discover open service requests that match your preferred categories and minimum budget.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    ),
  },
  {
    step: '03',
    title: 'Manage Requests',
    description: 'Receive direct job invitations from requesters and accept or decline with one click.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    step: '04',
    title: 'Track & Grow',
    description: 'Control your availability status, track active jobs, and keep preferences up to date.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
        <polyline points="17 6 23 6 23 12" />
      </svg>
    ),
  },
];

export default function HowItWorksSection() {
  const [roleTab, setRoleTab] = useState('requester');
  const steps = roleTab === 'requester' ? REQUESTER_STEPS : WORKER_STEPS;

  return (
    <section id="how-it-works" className="lh-section lh-section-alt">
      <div className="lh-container">
        <div className="lh-section-header">
          <span className="lh-eyebrow">Simple Workflow</span>
          <h2>How HireHelper Works</h2>
          <p>
            Whether you need a hand with everyday tasks or want to offer your expertise, getting
            started takes just a few clear steps.
          </p>

          <div className="lh-role-switch" role="tablist" aria-label="Choose workflow role">
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'requester'}
              className={`lh-role-tab ${roleTab === 'requester' ? 'is-active' : ''}`}
              onClick={() => setRoleTab('requester')}
            >
              For Requesters
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'worker'}
              className={`lh-role-tab ${roleTab === 'worker' ? 'is-active' : ''}`}
              onClick={() => setRoleTab('worker')}
            >
              For Job Seekers
            </button>
          </div>
        </div>

        <div className="lh-steps-grid">
          {steps.map((item) => (
            <article key={item.step} className="lh-step-card">
              <div className="lh-step-top">
                <span className="lh-step-icon" aria-hidden="true">{item.icon}</span>
                <span className="lh-step-num">{item.step}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

