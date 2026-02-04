import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import LoginPage from './pages/Login';
import GoogleSuccess from './pages/GoogleSuccess';
import AdminRoutes from './routes/AdminRoutes'; // Import the routes file
import TeacherRoutes from './routes/TeacherRoutes';
import StudentRoutes from './routes/StudentRoutes';
// Protected Route Component
const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const token = localStorage.getItem('token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

function App() {
  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/google-success" element={<GoogleSuccess />} />

        {/* Admin Routes 
           Matches anything starting with /admin and delegates to AdminRoutes 
        */}
        <Route 
          path="/admin/*" 
          element={
            <ProtectedRoute>
              <AdminRoutes />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/teacher/*" 
          element={
            <ProtectedRoute>
              <TeacherRoutes />
            </ProtectedRoute>
          } 
        />
         <Route 
          path="/student/*" 
          element={
            <ProtectedRoute>
              <StudentRoutes />
            </ProtectedRoute>
          } 
        />
      </Routes>
    </Router>
  );
}

export default App;