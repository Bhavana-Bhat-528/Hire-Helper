import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';

/**
 * App — application root.
 *
 * Initialization order:
 *  1. BrowserRouter — provides URL-based routing (one instance, at the root)
 *  2. AuthProvider  — loads the authenticated session; child routes wait for this
 *  3. AppRoutes     — renders the appropriate portal based on URL + auth state
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
