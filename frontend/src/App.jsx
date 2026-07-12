import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/layout/AppShell.tsx';
import ProtectedRoute from './components/ProtectedRoute';
import SuperAdminRoute from './components/SuperAdminRoute';
import AdminPage from './features/admin/AdminPage';
import AlertsPage from './features/alerts/AlertsPage';
import BillingPage from './features/billing/BillingPage';
import ContentsPage from './features/contents/ContentsPage';
import IngestionPage from './features/ingestion/IngestionPage';
import OverviewPage from './features/overview/OverviewPage';
import ProfileDetailPage from './features/profiles/ProfileDetailPage';
import ProfilesPage from './features/profiles/ProfilesPage';
import QueuePage from './features/queue/QueuePage.tsx';
import RulesPage from './features/rules/RulesPage';
import SettingsPage from './features/settings/SettingsPage';
import Connect from './pages/Connect';
import ConnectError from './pages/ConnectError';
import ConnectSuccess from './pages/ConnectSuccess';
import Home from './pages/Home';
import Login from './pages/Login.tsx';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/connect/success" element={<ConnectSuccess />} />
        <Route path="/connect/error" element={<ConnectError />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<OverviewPage />} />
          <Route path="profiles" element={<ProfilesPage />} />
          <Route path="profiles/:id" element={<ProfileDetailPage />} />
          <Route path="ingestion" element={<IngestionPage />} />
          <Route path="queue" element={<QueuePage />} />
          <Route path="contents" element={<ContentsPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="rules" element={<RulesPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route
            path="admin"
            element={
              <SuperAdminRoute>
                <AdminPage />
              </SuperAdminRoute>
            }
          />
        </Route>
        <Route path="/admin" element={<Navigate to="/dashboard/admin" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
