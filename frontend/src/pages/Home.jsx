import { Navigate } from 'react-router-dom';

/** Root redirects to platform login; Instagram users use /connect?invite=… */
export default function Home() {
  return <Navigate to="/login" replace />;
}
