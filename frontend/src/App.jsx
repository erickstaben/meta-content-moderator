import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import ProtectedRoute from './components/ProtectedRoute';
import IngestionPage from './features/ingestion/IngestionPage';
import OverviewPage from './features/overview/OverviewPage';
import ProfilesPage from './features/profiles/ProfilesPage';
import Connect from './pages/Connect';
import ConnectError from './pages/ConnectError';
import ConnectSuccess from './pages/ConnectSuccess';
import Home from './pages/Home';
import Login from './pages/Login';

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
          <Route path="ingestion" element={<IngestionPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
