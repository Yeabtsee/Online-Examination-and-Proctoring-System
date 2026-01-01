import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      if (user?.role === 'student') {
        const [examsRes, resultsRes] = await Promise.all([
          axios.get('/api/exams/available'),
          axios.get('/api/results')
        ]);
        setStats({
          availableExams: examsRes.data.exams.length,
          completedExams: resultsRes.data.results.filter(r => r.status !== 'in_progress').length
        });
      } else if (user?.role === 'instructor') {
        const [examsRes, resultsRes] = await Promise.all([
          axios.get('/api/exams'),
          axios.get('/api/results')
        ]);
        setStats({
          totalExams: examsRes.data.exams.length,
          publishedExams: examsRes.data.exams.filter(e => e.is_published).length,
          totalAttempts: resultsRes.data.results.length
        });
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="spinner" />;
  }

  return (
    <div className="container">
      <h1>Dashboard</h1>
      
      {user && !user.is_verified && user.role !== 'admin' && (
        <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
          <strong>Account Pending Verification</strong>
          <p style={{ margin: '0.5rem 0 0 0' }}>Your account is awaiting admin verification. You will have limited access until your account is verified.</p>
        </div>
      )}
      
      <div className="card">
        <h2>Welcome, {user?.name}!</h2>
        <p>Role: <strong>{user?.role}</strong></p>
      </div>

      {user?.role === 'student' && (
        <div className="card">
          <h3 className="card-header">Quick Actions</h3>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Link to="/exams" className="btn btn-primary">View Available Exams</Link>
            <Link to="/results" className="btn btn-secondary">View Results</Link>
          </div>
          {stats && (
            <div style={{ marginTop: '1rem' }}>
              <p>Available Exams: <strong>{stats.availableExams}</strong></p>
              <p>Completed Exams: <strong>{stats.completedExams}</strong></p>
            </div>
          )}
        </div>
      )}

      {user?.role === 'instructor' && (
        <div className="card">
          <h3 className="card-header">Quick Actions</h3>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Link to="/exams/create" className="btn btn-primary">Create New Exam</Link>
            <Link to="/exams" className="btn btn-secondary">Manage Exams</Link>
            <Link to="/results" className="btn btn-secondary">View Results</Link>
            <Link to="/permissions" className="btn btn-secondary">Manage Permissions</Link>
          </div>
          {stats && (
            <div style={{ marginTop: '1rem' }}>
              <p>Total Exams: <strong>{stats.totalExams}</strong></p>
              <p>Published Exams: <strong>{stats.publishedExams}</strong></p>
              <p>Total Attempts: <strong>{stats.totalAttempts}</strong></p>
            </div>
          )}
        </div>
      )}

      {user?.role === 'proctor' && (
        <div className="card">
          <h3 className="card-header">Proctor Panel</h3>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Link to="/proctor/monitor" className="btn btn-primary">Monitor Live Exams</Link>
          </div>
        </div>
      )}

      {user?.role === 'admin' && (
        <div className="card">
          <h3 className="card-header">Admin Panel</h3>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Link to="/exams" className="btn btn-primary">View All Exams</Link>
            <Link to="/results" className="btn btn-secondary">View All Results</Link>
            <Link to="/users" className="btn btn-secondary">Manage Users</Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

