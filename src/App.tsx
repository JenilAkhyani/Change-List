import type { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { getStoredUserId } from './api';
import Header from './components/Header';
import LoginPage from './pages/LoginPage';
import RequestDetailPage from './pages/RequestDetailPage';
import RequestListPage from './pages/RequestListPage';

function RequireUser({ children }: { children: ReactElement }) {
  return getStoredUserId() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireUser>
            <>
              <Header />
              <RequestListPage />
            </>
          </RequireUser>
        }
      />
      <Route
        path="/requests/:id"
        element={
          <RequireUser>
            <>
              <Header />
              <RequestDetailPage />
            </>
          </RequireUser>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
