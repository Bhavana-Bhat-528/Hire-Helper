import { useNavigate } from 'react-router-dom';

const SERVICE_CATEGORIES = [
  {
    name: 'Plumbing',
    description: 'Pipe repairs, leak fixes, faucet installations, and bathroom maintenance.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    ),
  },
  {
    name: 'Electrical',
    description: 'Wiring checks, fixture mounting, switchboard work, and appliance hookups.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
  {
    name: 'Cleaning',
    description: 'Deep home cleaning, office upkeep, move-in prep, and sanitization.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" />
      </svg>
    ),
  },
  {
    name: 'Tutoring',
    description: 'Personalized academic coaching, test prep, and skill mentoring.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    ),
  },
  {
    name: 'Delivery',
    description: 'Reliable local parcel drops, errands, and scheduled item transport.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="3" width="15" height="13" />
        <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
        <circle cx="5.5" cy="18.5" r="2.5" />
        <circle cx="18.5" cy="18.5" r="2.5" />
      </svg>
    ),
  },
  {
    name: 'Design',
    description: 'Graphic assets, interior layout ideas, branding, and digital visuals.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19l7-7 3 3-7 7-3-3z" />
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
        <path d="M2 2l7.586 7.586" />
      </svg>
    ),
  },
  {
    name: 'Other',
    description: 'General handyman help, custom errands, and specialized local tasks.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
];

export default function ExploreServicesSection() {
  const navigate = useNavigate();

  const handleCategoryClick = (categoryName) => {
    navigate(`/user/providers?category=${encodeURIComponent(categoryName)}`);
  };

  return (
    <section id="explore-services" className="lh-section">
      <div className="lh-container">
        <div className="lh-section-header">
          <span className="lh-eyebrow">Service Categories</span>
          <h2>Explore Services</h2>
          <p>
            Select a category to discover skilled professionals available for your task.
          </p>
        </div>

        <div className="lh-categories-grid">
          {SERVICE_CATEGORIES.map((category) => (
            <button
              key={category.name}
              type="button"
              className="lh-category-card"
              onClick={() => handleCategoryClick(category.name)}
            >
              <span className="lh-category-icon" aria-hidden="true">
                {category.icon}
              </span>
              <div className="lh-category-body">
                <h3>{category.name}</h3>
                <p>{category.description}</p>
              </div>
              <span className="lh-category-arrow" aria-hidden="true">
                →
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

