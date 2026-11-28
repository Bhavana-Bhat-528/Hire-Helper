const TRUST_PILLARS = [
  {
    tag: 'Verified Onboarding',
    title: 'Email OTP Account Verification',
    description:
      'Every new Requester and Job Seeker verifies their email address before signing in, keeping marketplace interactions accountable.',
  },
  {
    tag: 'Role Separation',
    title: 'Clear Permissions & Privacy',
    description:
      'Protected routes keep Requester and Job Seeker workspaces isolated, while workers retain full control over public profile visibility.',
  },
  {
    tag: 'Transparent Workflow',
    title: 'Persistent Preferences & Live Sync',
    description:
      'Saved job preferences, portfolio details, and request statuses stay synchronized with MongoDB and live Socket.IO notifications.',
  },
];

export default function TrustSection() {
  return (
    <section className="lh-section lh-section-alt" aria-label="Platform trust and safeguards">
      <div className="lh-container">
        <div className="lh-section-header">
          <span className="lh-eyebrow">Trust &amp; Transparency</span>
          <h2>Designed for Safe Collaboration</h2>
          <p>
            HireHelper prioritizes straightforward workflows, verified accounts, and user-controlled
            privacy from signup to task completion.
          </p>
        </div>

        <div className="lh-trust-grid">
          {TRUST_PILLARS.map((pillar) => (
            <article key={pillar.title} className="lh-trust-card">
              <span className="lh-trust-tag">{pillar.tag}</span>
              <h3>{pillar.title}</h3>
              <p>{pillar.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

