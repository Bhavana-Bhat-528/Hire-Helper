import { Link } from 'react-router-dom';

export default function FinalCtaSection() {
  return (
    <section className="lh-final-cta">
      <div className="lh-container">
        <div className="lh-cta-banner">
          <div className="lh-cta-copy">
            <h2>Ready to Find Help or Share Your Skills?</h2>
            <p>
              Join HireHelper and become part of a community that makes finding services and
              discovering opportunities easier.
            </p>
          </div>
          <div className="lh-cta-actions">
            <Link to="/signup?role=business" className="lh-btn lh-btn-light lh-btn-lg">
              Find a Professional
            </Link>
            <Link to="/signup?role=jobseeker" className="lh-btn lh-btn-outline-light lh-btn-lg">
              Join as a Job Seeker
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

