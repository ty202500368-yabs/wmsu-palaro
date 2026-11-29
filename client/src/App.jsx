import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import SchedulesPage from './pages/SchedulesPage';
import BracketsPage from './pages/BracketsPage';
import TeamsPage from './pages/TeamsPage';
import MyTeamsPage from './pages/MyTeamsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import NewsPage from './pages/NewsPage';
import TryoutsPage from './pages/TryoutsPage';
import MedalTallyPage from './pages/MedalTallyPage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function PageContainer({ children }) {
  return <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</div>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-[#faf8f6]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/schedules" element={<PageContainer><SchedulesPage /></PageContainer>} />
              <Route path="/brackets" element={<PageContainer><BracketsPage /></PageContainer>} />
              <Route path="/teams" element={<PageContainer><TeamsPage /></PageContainer>} />
              <Route path="/medal-tally" element={<PageContainer><MedalTallyPage /></PageContainer>} />
              <Route path="/news" element={<PageContainer><NewsPage /></PageContainer>} />
              <Route
                path="/tryouts"
                element={
                  <ProtectedRoute>
                    <PageContainer><TryoutsPage /></PageContainer>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-teams"
                element={
                  <ProtectedRoute>
                    <PageContainer><MyTeamsPage /></PageContainer>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['college_admin', 'super_admin']}>
                    <PageContainer><AdminDashboardPage /></PageContainer>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
