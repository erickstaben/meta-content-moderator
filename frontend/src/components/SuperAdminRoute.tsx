import { type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

type Props = {
  children: ReactNode;
};

export default function SuperAdminRoute({ children }: Props) {
  const role = localStorage.getItem('userRole');
  if (role !== 'SUPER_ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
