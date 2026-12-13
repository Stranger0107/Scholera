import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, RequireAuth } from './auth';
import { StoreProvider } from './store/store';
import { ToastProvider } from './components/ui';
import Login from './pages/Login';
import ModulesPage from './pages/Modules';
import AnnouncementsPage from './pages/Announcements';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <StoreProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/modules" element={<RequireAuth><ModulesPage /></RequireAuth>} />
              <Route path="/announcements" element={<RequireAuth><AnnouncementsPage /></RequireAuth>} />
              <Route path="*" element={<Navigate to="/modules" replace />} />
            </Routes>
          </ToastProvider>
        </StoreProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
