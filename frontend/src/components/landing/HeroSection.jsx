import { Link } from 'react-router-dom';

export default function HeroSection() {
  return (
    <section id="hero" className="lh-hero">
      <div className="lh-container lh-hero-grid">
        <div className="lh-hero-copy">
          <span className="lh-eyebrow">Trusted Local Services &amp; Skilled Work</span>
          <h1 className="lh-hero-title">
            Find the Right Help. Offer Your Skills. Grow Together.
          </h1>
          <p className="lh-hero-desc">
            HireHelper connects people looking for reliable services with skilled professionals
            ready to get the job done. Discover opportunities, connect with workers and make
            everyday tasks easier.
          </p>

          <div className="lh-hero-ctas">
            <Link to="/signup?role=business" className="lh-btn lh-btn-primary lh-btn-lg">
              Find a Professional
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>
            <Link to="/signup?role=jobseeker" className="lh-btn lh-btn-outline lh-btn-lg">
              Become a Job Seeker
            </Link>
          </div>

          <div className="lh-hero-highlights">
            <span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Verified email accounts
            </span>
            <span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Direct service requests
            </span>
            <span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Real-time status updates
            </span>
          </div>
        </div>

        <div className="lh-hero-visual" aria-hidden="true">
          <div className="lh-visual-card lh-visual-main">
            <svg viewBox="0 0 480 390" fill="none" xmlns="http://www.w3.org/2000/svg" className="lh-hero-svg">
              <rect x="20" y="20" width="440" height="350" rx="28" fill="#F0F7F5" />
              <circle cx="385" cy="95" r="56" fill="#DDEBE9" />
              <circle cx="95" cy="305" r="44" fill="#FCEBCB" opacity="0.7" />

              {/* Connection arc */}
              <path
                d="M148 168C198 118 282 118 332 168"
                stroke="#0E5C56"
                strokeWidth="3"
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
              <circle cx="240" cy="130" r="18" fill="#0E5C56" />
              <path d="M233 130L238 135L248 125" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />

              {/* Left card: Requester */}
              <rect x="44" y="135" width="168" height="148" rx="18" fill="#FFFFFF" stroke="#DCE7E4" strokeWidth="1.5" />
              <circle cx="82" cy="174" r="20" fill="#DDEBE9" />
              <circle cx="82" cy="170" r="7" fill="#0E5C56" />
              <path d="M69 188C71.5 181 76.5 178 82 178C87.5 178 92.5 181 95 188" fill="#0E5C56" />
              <rect x="112" y="162" width="76" height="10" rx="5" fill="#1E1B16" />
              <rect x="112" y="179" width="52" height="7" rx="3.5" fill="#94A3B8" />
              <rect x="62" y="210" width="132" height="22" rx="8" fill="#F6F2EA" />
              <rect x="72" y="218" width="72" height="6" rx="3" fill="#0E5C56" />
              <rect x="62" y="242" width="90" height="22" rx="11" fill="#0E5C56" />
              <rect x="78" y="250" width="58" height="6" rx="3" fill="#FFFFFF" />

              {/* Right card: Skilled Worker */}
              <rect x="268" y="135" width="168" height="148" rx="18" fill="#FFFFFF" stroke="#DCE7E4" strokeWidth="1.5" />
              <circle cx="306" cy="174" r="20" fill="#FCEBCB" />
              <circle cx="306" cy="170" r="7" fill="#0A413D" />
              <path d="M293 188C295.5 181 300.5 178 306 178C311.5 178 316.5 181 319 188" fill="#0A413D" />
              <rect x="336" y="162" width="78" height="10" rx="5" fill="#1E1B16" />
              <rect x="336" y="179" width="58" height="7" rx="3.5" fill="#10B981" />
              <rect x="286" y="210" width="58" height="20" rx="10" fill="#DDEBE9" />
              <rect x="350" y="210" width="66" height="20" rx="10" fill="#DDEBE9" />
              <rect x="286" y="242" width="130" height="22" rx="11" fill="#10B981" />
              <rect x="314" y="250" width="74" height="6" rx="3" fill="#FFFFFF" />

              {/* Bottom floating status bar */}
              <rect x="115" y="308" width="250" height="44" rx="14" fill="#FFFFFF" stroke="#DCE7E4" strokeWidth="1.5" />
              <circle cx="142" cy="330" r="10" fill="#10B981" fillOpacity="0.16" />
              <circle cx="142" cy="330" r="4.5" fill="#10B981" />
              <rect x="162" y="322" width="112" height="7" rx="3.5" fill="#1E1B16" />
              <rect x="162" y="334" width="78" height="5" rx="2.5" fill="#6E6659" />
              <rect x="294" y="320" width="54" height="20" rx="10" fill="#DDEBE9" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}

