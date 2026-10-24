import { useState } from 'react';
import { AuthProvider } from './context/AuthContext.jsx';
import UserLayout from './components/layout/UserLayout.jsx';
import Feed from './pages/Feed.jsx';
import MyRequests from './pages/MyRequests.jsx';
import SubmitRequest from './pages/SubmitRequest.jsx';
import ServiceProviders from './pages/ServiceProviders.jsx';
import ProviderProfile from './pages/ProviderProfile.jsx';
import Settings from './pages/Settings.jsx';

function MainApp() {
  const [currentTab, setCurrentTab] = useState('feed');
  const [selectedProviderId, setSelectedProviderId] = useState(null);
  const [preselectedCategory, setPreselectedCategory] = useState(null);
  const [preselectedProvider, setPreselectedProvider] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleSelectCategory = (cat) => {
    setPreselectedCategory(cat);
  };

  const handleViewProviderProfile = (providerId) => {
    setSelectedProviderId(providerId);
    setCurrentTab('provider-profile');
  };

  const handleClearPreselection = () => {
    setPreselectedCategory(null);
    setPreselectedProvider(null);
  };

  const renderActivePage = () => {
    switch (currentTab) {
      case 'feed':
        return (
          <Feed
            onNavigate={setCurrentTab}
            onSelectCategory={handleSelectCategory}
            onViewProviderProfile={handleViewProviderProfile}
          />
        );
      case 'my-requests':
        return (
          <MyRequests
            onNavigate={setCurrentTab}
            showToast={showToast}
            onViewProviderProfile={handleViewProviderProfile}
          />
        );
      case 'submit-request':
        return (
          <SubmitRequest
            onNavigate={setCurrentTab}
            showToast={showToast}
            preselectedProvider={preselectedProvider}
            preselectedCategory={preselectedCategory}
            onClearPreselection={handleClearPreselection}
          />
        );
      case 'providers':
        return (
          <ServiceProviders
            onNavigate={setCurrentTab}
            onViewProviderProfile={handleViewProviderProfile}
            initialCategory={preselectedCategory}
          />
        );
      case 'provider-profile':
        return (
          <ProviderProfile
            providerId={selectedProviderId}
            onNavigate={setCurrentTab}
            showToast={showToast}
          />
        );
      case 'settings':
        return <Settings showToast={showToast} />;
      default:
        return (
          <Feed
            onNavigate={setCurrentTab}
            onSelectCategory={handleSelectCategory}
            onViewProviderProfile={handleViewProviderProfile}
          />
        );
    }
  };

  return (
    <UserLayout
      currentTab={currentTab}
      onNavigate={setCurrentTab}
      toast={toastMessage}
      onClearToast={() => setToastMessage(null)}
    >
      {renderActivePage()}
    </UserLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
