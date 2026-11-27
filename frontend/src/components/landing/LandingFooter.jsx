import { Link } from 'react-router-dom';

export default function LandingFooter() {
  const currentYear = new Date().getFullYear();

  const scrollToSection = (event, id) => {
    event.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <footer className="lh-footer">
      <div className="lh-container">
        <div className="lh-footer-grid">
          <div className="lh-footer-brand">
            <div className="lh-brand">
              <span className="lh-brand-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <span className="lh-brand-text">
                <strong>HireHelper</strong>
                <small>Everyday Services Solved</small>
              </span>
            </div>
            <p className="lh-footer-desc">
              A service marketplace connecting people who need reliable help with skilled local
              professionals.
            </p>
          </div>

          <div className="lh-footer-col">
            <h4>Quick Links</h4>
            <ul>
              <li><a href="#hero" onClick={(e) => scrollToSection(e, 'hero')}>Home</a></li>
              <li><a href="#how-it-works" onClick={(e) => scrollToSection(e, 'how-it-works')}>How It Works</a></li>
              <li><a href="#explore-services" onClick={(e) => scrollToSection(e, 'explore-services')}>Find Services</a></li>
              <li><a href="#for-job-seekers" onClick={(e) => scrollToSection(e, 'for-job-seekers')}>For Job Seekers</a></li>
              <li><a href="#about-us" onClick={(e) => scrollToSection(e, 'about-us')}>About Us</a></li>
            </ul>
          </div>

          <div className="lh-footer-col">
            <h4>Account</h4>
            <ul>
              <li><Link to="/login">Login</Link></li>
              <li><Link to="/signup">Sign Up</Link></li>
              <li><Link to="/signup?role=business">Find a Professional</Link></li>
              <li><Link to="/signup?role=jobseeker">Join as a Job Seeker</Link></li>
            </ul>
          </div>
        </div>

        <div className="lh-footer-bottom">
          <p>&copy; {currentYear} HireHelper. All rights reserved.</p>
          <p className="lh-footer-note">Built for Service Requesters &amp; Skilled Workers</p>
        </div>
      </div>
    </footer>
  );
}

