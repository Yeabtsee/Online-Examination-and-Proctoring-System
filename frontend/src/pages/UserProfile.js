import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const UserProfile = () => {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { user: currentUser } = useAuth();

  useEffect(() => {
    fetchUserProfile();
  }, [id]);

  const fetchUserProfile = async () => {
    try {
      const response = await axios.get(`/api/auth/users/${id}`);
      setUser(response.data.user);
    } catch (err) {
      setError('Failed to fetch user profile');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    try {
      setError('');
      setSuccess('');
      await axios.put(`/api/auth/users/${id}/verify`);
      setSuccess('User verified successfully');
      // Refresh user data
      fetchUserProfile();
    } catch (err) {
      setError('Failed to verify user');
      console.error(err);
    }
  };

  if (loading) return <div className="spinner" />;
  if (error) return <div className="error-message">{error}</div>;
  if (!user) return <div className="error-message">User not found</div>;

  return (
    <div className="container">
      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>User Profile</h2>
          <div>
            <Link to="/users" className="btn btn-secondary" style={{ marginRight: '10px' }}>Back to Users</Link>
            <Link to="/dashboard" className="btn btn-secondary">Dashboard</Link>
          </div>
        </div>
        <div className="profile-info" style={{ padding: '20px' }}>
          <div style={{ marginBottom: '15px' }}>
            <strong>ID:</strong> {user.id}
          </div>
          <div style={{ marginBottom: '15px' }}>
            <strong>Name:</strong> {user.name}
          </div>
          <div style={{ marginBottom: '15px' }}>
            <strong>Email:</strong> {user.email}
          </div>
          <div style={{ marginBottom: '15px' }}>
            <strong>Role:</strong> 
            <span className={`badge badge-${user.role}`} style={{ marginLeft: '10px' }}>
              {user.role}
            </span>
          </div>
          <div style={{ marginBottom: '15px' }}>
            <strong>Verification Status:</strong> 
            <span className={`badge ${user.is_verified ? 'badge-success' : 'badge-error'}`} style={{ marginLeft: '10px' }}>
              {user.is_verified ? 'Verified' : 'Unverified'}
            </span>
            {currentUser?.role === 'admin' && !user.is_verified && (
              <button
                className="btn btn-primary"
                style={{ marginLeft: '10px', padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                onClick={handleVerify}
              >
                Verify User
              </button>
            )}
          </div>
          <div style={{ marginBottom: '15px' }}>
            <strong>Joined:</strong> {new Date(user.created_at).toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;
