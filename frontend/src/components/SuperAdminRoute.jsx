import { Navigate } from 'react-router-dom';

export default function SuperAdminRoute({ children }) {
  const role = localStorage.getItem('userRole');
  if (role !== 'SUPER_ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
