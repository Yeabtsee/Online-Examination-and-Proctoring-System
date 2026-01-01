import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import PrivateRoute from './components/PrivateRoute';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import ExamList from './pages/ExamList';
import ExamCreate from './pages/ExamCreate';
import ExamEdit from './pages/ExamEdit';
import ExamTake from './pages/ExamTake';
import Results from './pages/Results';
import ResultDetail from './pages/ResultDetail';
import ProctorMonitor from './pages/ProctorMonitor';
import Profile from './pages/Profile';
import UserList from './pages/UserList';
import UserProfile from './pages/UserProfile';
import ManagePermissions from './pages/ManagePermissions';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Navbar />
          <div className="container">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/dashboard"
                element={
                  <PrivateRoute>
                    <Dashboard />
                  </PrivateRoute>
                }
              />
              <Route
                path="/exams"
                element={
                  <PrivateRoute>
                    <ExamList />
                  </PrivateRoute>
                }
              />
              <Route
                path="/exams/create"
                element={
                  <PrivateRoute allowedRoles={['instructor', 'admin']}>
                    <ExamCreate />
                  </PrivateRoute>
                }
              />
              <Route
                path="/exams/:id/edit"
                element={
                  <PrivateRoute allowedRoles={['instructor', 'admin']}>
                    <ExamEdit />
                  </PrivateRoute>
                }
              />
              <Route
                path="/exams/:id/take"
                element={
                  <PrivateRoute allowedRoles={['student']}>
                    <ExamTake />
                  </PrivateRoute>
                }
              />
              <Route
                path="/results"
                element={
                  <PrivateRoute>
                    <Results />
                  </PrivateRoute>
                }
              />
              <Route
                path="/results/:attemptId"
                element={
                  <PrivateRoute>
                    <ResultDetail />
                  </PrivateRoute>
                }
              />
              <Route
                path="/proctor/monitor"
                element={
                  <PrivateRoute roles={['proctor', 'admin', 'instructor']}>
                    <ProctorMonitor />
                  </PrivateRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <PrivateRoute>
                    <Profile />
                  </PrivateRoute>
                }
              />
              <Route
                path="/users"
                element={
                  <PrivateRoute allowedRoles={['admin']}>
                    <UserList />
                  </PrivateRoute>
                }
              />
              <Route
                path="/users/:id"
                element={
                  <PrivateRoute allowedRoles={['admin']}>
                    <UserProfile />
                  </PrivateRoute>
                }
              />
              <Route
                path="/permissions"
                element={
                  <PrivateRoute allowedRoles={['instructor']}>
                    <ManagePermissions />
                  </PrivateRoute>
                }
              />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </div>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;

