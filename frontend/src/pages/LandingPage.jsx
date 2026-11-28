import './LandingPage.css';
import LandingNavbar from '../components/landing/LandingNavbar.jsx';
import HeroSection from '../components/landing/HeroSection.jsx';
import StatsSection from '../components/landing/StatsSection.jsx';
import HowItWorksSection from '../components/landing/HowItWorksSection.jsx';
import ExploreServicesSection from '../components/landing/ExploreServicesSection.jsx';
import ForJobSeekersSection from '../components/landing/ForJobSeekersSection.jsx';
import WhyChooseSection from '../components/landing/WhyChooseSection.jsx';
import TrustSection from '../components/landing/TrustSection.jsx';
import FinalCtaSection from '../components/landing/FinalCtaSection.jsx';
import LandingFooter from '../components/landing/LandingFooter.jsx';

export default function LandingPage() {
  return (
    <div className="lh-page">
      <LandingNavbar />
      <main>
        <HeroSection />
        <StatsSection />
        <HowItWorksSection />
        <ExploreServicesSection />
        <ForJobSeekersSection />
        <WhyChooseSection />
        <TrustSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}

