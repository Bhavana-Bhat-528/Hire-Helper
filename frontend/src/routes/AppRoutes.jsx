import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
} from "react-router-dom";

// Layouts
import UserLayout from "../components/layout/UserLayout.jsx";
import WorkerLayout from "../components/worker/WorkerLayout.jsx";

// Requester pages (existing — receive onNavigate prop)
import Feed from "../pages/Feed.jsx";
import MyRequests from "../pages/MyRequests.jsx";
import TaskDetails from "../pages/TaskDetails.jsx";
import SubmitRequest from "../pages/SubmitRequest.jsx";
import ServiceProviders from "../pages/ServiceProviders.jsx";
import ProviderProfile from "../pages/ProviderProfile.jsx";
import Notifications from "../pages/Notifications.jsx";
import Settings from "../pages/Settings.jsx";

// Worker pages
import WorkerDashboard from "../pages/worker/WorkerDashboard.jsx";
import WorkerFeed from "../pages/worker/WorkerFeed.jsx";
import WorkerJobDetail from "../pages/worker/WorkerJobDetail.jsx";
import WorkerRequests from "../pages/worker/WorkerRequests.jsx";
import WorkerProfile from "../pages/worker/WorkerProfile.jsx";
import WorkerSettings from "../pages/worker/WorkerSettings.jsx";
import WorkerSchedule from "../pages/worker/WorkerSchedule.jsx";
// Public
import LandingPage from "../pages/LandingPage.jsx";

// Admin portal
import AdminLayout from "../components/admin/AdminLayout.jsx";
import AdminOverview from "../pages/admin/AdminOverview.jsx";
import AdminUsers from "../pages/admin/AdminUsers.jsx";
import AdminTasks from "../pages/admin/AdminTasks.jsx";
import AdminAnalytics from "../pages/admin/AdminAnalytics.jsx";
import AdminAnnouncements from "../pages/admin/AdminAnnouncements.jsx";
import AdminActivityLog from "../pages/admin/AdminActivityLog.jsx";
import Login from "../pages/Login.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import Signup from "../pages/Signup.jsx";
import VerifyEmail from "../pages/VerifyEmail.jsx";
import ForgotPassword from "../pages/ForgotPassword.jsx";
import ResetPassword from "../pages/ResetPassword.jsx";

// Shared
import ComingSoon from "../pages/ComingSoon.jsx";
import NotFound from "../pages/NotFound.jsx";

import { useState } from "react";

// ── Requester portal wrapper ────────────────────────────────────────────────
//
// The existing page components accept legacy `onNavigate`, `onViewProviderProfile`
// etc. callback props. These wrappers bridge those callbacks to React Router APIs
// so the pages work identically without any modifications to their internals.

function RequesterPortal() {
  const navigate = useNavigate();
  const [preselectedCategory, setPreselectedCategory] = useState(null);
  const [preselectedProvider, setPreselectedProvider] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  // Maps the legacy tab names used in onNavigate calls to URL paths
  const handleNavigate = (tab, param) => {
    switch (tab) {
      case "feed":
        navigate("/user/feed");
        break;
      case "my-requests":
        navigate("/user/requests");
        break;
      case "task-details":
        navigate(`/user/requests/${param}`);
        break;
      case "submit-request":
        navigate("/user/requests/new");
        break;
      case "providers":
        navigate("/user/providers");
        break;
      case "notifications":
        navigate("/user/notifications");
        break;
      case "settings":
        navigate("/user/settings");
        break;
      // provider-profile is handled via URL param — navigate by ID
      default:
        navigate("/user/feed");
    }
  };

  const handleViewTaskDetails = (taskId) => {
    navigate(`/user/requests/${taskId}`);
  };

  const handleViewProviderProfile = (providerId, taskId) => {
    navigate(
      `/user/providers/${providerId}${taskId ? `?taskId=${taskId}` : ""}`,
    );
  };

  const handleSelectCategory = (cat) => {
    setPreselectedCategory(cat);
  };

  const handleClearPreselection = () => {
    setPreselectedCategory(null);
    setPreselectedProvider(null);
  };

  // Compute currentTab from current path for UserLayout
  const path = window.location.pathname;
  const currentTab = (() => {
    if (path.includes("/user/requests/new")) return "submit-request";
    if (path.includes("/user/requests")) return "my-requests";
    if (path.includes("/user/providers/")) return "provider-profile";
    if (path.includes("/user/providers")) return "providers";
    if (path.includes("/user/notifications")) return "notifications";
    if (path.includes("/user/settings")) return "settings";
    return "feed";
  })();

  return (
    <UserLayout
      currentTab={currentTab}
      onNavigate={handleNavigate}
      toast={toast}
      onClearToast={() => setToast(null)}
    >
      <Routes>
        <Route index element={<Navigate to="feed" replace />} />
        <Route
          path="feed"
          element={
            <Feed
              onNavigate={handleNavigate}
              onSelectCategory={handleSelectCategory}
              onViewProviderProfile={handleViewProviderProfile}
            />
          }
        />
        <Route
          path="requests"
          element={
            <MyRequests
              onNavigate={handleNavigate}
              showToast={showToast}
              onViewProviderProfile={handleViewProviderProfile}
              onViewTaskDetails={handleViewTaskDetails}
            />
          }
        />
        <Route
          path="requests/:taskId"
          element={
            <TaskDetailsWrapper
              showToast={showToast}
              onNavigate={handleNavigate}
              onViewProviderProfile={handleViewProviderProfile}
            />
          }
        />
        <Route
          path="requests/new"
          element={
            <SubmitRequest
              onNavigate={handleNavigate}
              showToast={showToast}
              preselectedProvider={preselectedProvider}
              preselectedCategory={preselectedCategory}
              onClearPreselection={handleClearPreselection}
            />
          }
        />
        <Route
          path="providers"
          element={
            <ServiceProviders
              onNavigate={handleNavigate}
              onViewProviderProfile={handleViewProviderProfile}
              initialCategory={preselectedCategory}
            />
          }
        />
        <Route
          path="providers/:providerId"
          element={
            <ProviderProfileWrapper
              showToast={showToast}
              onNavigate={handleNavigate}
            />
          }
        />
        <Route
          path="notifications"
          element={
            <Notifications
              portalType="user"
              onNavigate={handleNavigate}
              showToast={showToast}
            />
          }
        />
        <Route path="settings" element={<Settings showToast={showToast} />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </UserLayout>
  );
}

/**
 * Bridges the URL param :providerId to the existing ProviderProfile
 * component's `providerId` prop, enabling direct URL access and refresh.
 */
function ProviderProfileWrapper({ showToast, onNavigate }) {
  const { providerId } = useParams();
  return (
    <ProviderProfile
      providerId={providerId}
      onNavigate={onNavigate}
      showToast={showToast}
    />
  );
}

/**
 * Bridges the URL param :taskId to the TaskDetails component,
 * enabling direct URL navigation and refresh.
 */
function TaskDetailsWrapper({ showToast, onNavigate, onViewProviderProfile }) {
  const { taskId } = useParams();
  return (
    <TaskDetails
      taskId={taskId}
      showToast={showToast}
      onNavigate={onNavigate}
      onViewProviderProfile={onViewProviderProfile}
    />
  );
}

// ── App Routes ──────────────────────────────────────────────────────────────
//
// Routing strategy (CORRECTED):
//
//  /           → Redirects to /user/feed (requester portal), same as before
//                the worker dashboard was added. No role-based logic at root.
//
//  /user/*     → Requester portal sub-pages (feed, requests, providers, settings)
//                No ProtectedRoute gate — functions as it did originally.
//
//  /worker/*   → Worker portal (dashboard, jobs, requests, schedule, profile,
//                settings). Independently accessible. No redirect loop.
//
// The landing page has not been built yet. When it is ready it will replace
// the Navigate redirect at '/'. Until then, '/' goes to the requester feed.

function PublicHomeRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div
        className="route-loading"
        aria-live="polite"
        aria-label="Loading session"
      >
        <div className="route-loading-spinner" />
      </div>
    );
  }

  if (user) {
    const homes = { jobseeker: "/worker/dashboard", admin: "/admin/dashboard" };
    const home = homes[user.role] || "/user/feed";
    return <Navigate to={home} replace />;
  }

  return <LandingPage />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicHomeRoute />} />

      {/* Requester portal — all /user/* sub-pages */}
      <Route element={<ProtectedRoute allowedRole="business" />}>
        <Route path="/user/*" element={<RequesterPortal />} />
      </Route>
      {/* Convenience redirect: /user → /user/feed */}
      <Route path="/user" element={<Navigate to="/user/feed" replace />} />

      {/* Worker portal — independently accessible at /worker/* */}
      <Route element={<ProtectedRoute allowedRole="jobseeker" />}>
        <Route element={<WorkerLayout />}>
          <Route
            path="/worker"
            element={<Navigate to="/worker/dashboard" replace />}
          />
          <Route path="/worker/dashboard" element={<WorkerDashboard />} />
          <Route path="/worker/jobs" element={<WorkerFeed />} />
          <Route path="/worker/jobs/:taskId" element={<WorkerJobDetail />} />
          <Route path="/worker/requests" element={<WorkerRequests />} />
          <Route
            path="/worker/notifications"
            element={<Notifications portalType="worker" />}
          />
          <Route path="/worker/schedule" element={<WorkerSchedule />} />
          <Route path="/worker/profile" element={<WorkerProfile />} />
          <Route path="/worker/settings" element={<WorkerSettings />} />
        </Route>
      </Route>

      {/* Admin portal: /admin/* */}
      <Route element={<ProtectedRoute allowedRole="admin" />}>
        <Route element={<AdminLayout />}>
          <Route
            path="/admin"
            element={<Navigate to="/admin/dashboard" replace />}
          />
          <Route path="/admin/dashboard" element={<AdminOverview />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/tasks" element={<AdminTasks />} />
          <Route path="/admin/analytics" element={<AdminAnalytics />} />
          <Route path="/admin/announcements" element={<AdminAnnouncements />} />
          <Route path="/admin/activity" element={<AdminActivityLog />} />
        </Route>
      </Route>

      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
