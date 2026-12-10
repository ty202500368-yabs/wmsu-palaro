import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import SchedulesPage from './pages/SchedulesPage';
import BracketsPage from './pages/BracketsPage';
import TeamsPage from './pages/TeamsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import NewsPage from './pages/NewsPage';
import TryoutsPage from './pages/TryoutsPage';
import MedalTallyPage from './pages/MedalTallyPage';
import ProfilePage from './pages/ProfilePage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-slate-500" role="status" aria-busy="true">
        Verifying session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function PageContainer({ children }) {
  return <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7">{children}</div>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen flex flex-col bg-[#f8f6f2] dark:bg-[#0f1115] text-slate-900 dark:text-slate-100 transition-colors duration-200">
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
                path="/profile"
                element={
                  <ProtectedRoute roles={['student']}>
                    <PageContainer><ProfilePage /></PageContainer>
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
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  );
}
