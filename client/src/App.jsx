import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Events from './pages/Events';
import EventDetails from './pages/EventDetails';
import Login from './pages/Login';
import Signup from './pages/Signup';
import MyTickets from './pages/MyTickets';
import CreateEvent from './pages/CreateEvent';
import CheckIn from './pages/CheckIn';
import Dashboard from './pages/Dashboard';
import './App.css';

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading } = useAuth();

  if (loading) {
    return <p className="page-status">Loading...</p>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        <Routes>
          {/* Public pages */}
          <Route path="/" element={<Events />} />
          <Route path="/events/:id" element={<EventDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          {/* Attendee-only page */}
          <Route
            path="/my-tickets"
            element={
              <ProtectedRoute allowedRoles={['attendee']}>
                <MyTickets />
              </ProtectedRoute>
            }
          />

          {/* Organiser-only pages */}
          <Route
            path="/create-event"
            element={
              <ProtectedRoute allowedRoles={['organiser']}>
                <CreateEvent />
              </ProtectedRoute>
            }
          />
          <Route
            path="/check-in"
            element={
              <ProtectedRoute allowedRoles={['organiser']}>
                <CheckIn />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['organiser']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          {/* Catch-all: redirect unknown URLs to home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}