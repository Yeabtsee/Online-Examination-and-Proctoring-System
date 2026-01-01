import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const ExamCreate = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    duration: '',
    start_time: '',
    end_time: '',
    proctor_id: ''
  });
  const [proctors, setProctors] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchProctors = async () => {
      try {
        const res = await axios.get('/api/auth/proctors');
        setProctors(res.data.proctors);
      } catch (err) {
        console.error('Failed to fetch proctors', err);
      }
    };
    fetchProctors();
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const [permissions, setPermissions] = useState([]);
  const [newPermission, setNewPermission] = useState({ email: '', can_edit: false, can_publish: false });

  const handleAddPermission = () => {
    if (newPermission.email) {
      setPermissions([...permissions, newPermission]);
      setNewPermission({ email: '', can_edit: false, can_publish: false });
    }
  };

  const handleRemovePermission = (index) => {
    setPermissions(permissions.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await axios.post('/api/exams', { ...formData, permissions });
      navigate(`/exams/${response.data.exam.id}/edit`);
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to create exam');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '800px' }}>
      <h1>Create Exam</h1>
      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="grid">
            <div>
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  className="form-control"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  className="form-control"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows="4"
                />
              </div>
            </div>
            <div>
              <div className="form-group">
                <label>Duration (minutes) *</label>
                <input
                  type="number"
                  className="form-control"
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  min="1"
                  required
                />
              </div>
              <div className="form-group">
                <label>Start Time *</label>
                <input
                  type="datetime-local"
                  className="form-control"
                  name="start_time"
                  value={formData.start_time}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>End Time *</label>
                <input
                  type="datetime-local"
                  className="form-control"
                  name="end_time"
                  value={formData.end_time}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Assign Proctor</label>
                <select
                  className="form-control"
                  name="proctor_id"
                  value={formData.proctor_id}
                  onChange={handleChange}
                >
                  <option value="">Select a Proctor (Optional)</option>
                  {proctors.map(proctor => (
                    <option key={proctor.id} value={proctor.id}>
                      {proctor.name} ({proctor.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="card" style={{ marginTop: '1rem', background: '#f9f9f9' }}>
            <h3 className="card-header">Share with other Instructors</h3>
            <div className="grid" style={{ alignItems: 'end' }}>
              <div className="form-group">
                <label>Instructor Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={newPermission.email}
                  onChange={(e) => setNewPermission({ ...newPermission, email: e.target.value })}
                  placeholder="email@example.com"
                />
              </div>
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={newPermission.can_edit}
                    onChange={(e) => setNewPermission({ ...newPermission, can_edit: e.target.checked })}
                  />
                  Can Edit
                </label>
              </div>
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={newPermission.can_publish}
                    onChange={(e) => setNewPermission({ ...newPermission, can_publish: e.target.checked })}
                  />
                  Can Publish
                </label>
              </div>
              <div className="form-group">
                <button type="button" className="btn btn-secondary" onClick={handleAddPermission}>Add</button>
              </div>
            </div>

            {permissions.length > 0 && (
              <table className="table" style={{ marginTop: '1rem' }}>
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Permissions</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {permissions.map((p, index) => (
                    <tr key={index}>
                      <td>{p.email}</td>
                      <td>
                        <span className="badge badge-student">View</span>
                        {p.can_edit && <span className="badge badge-instructor">Edit</span>}
                        {p.can_publish && <span className="badge badge-admin">Publish</span>}
                      </td>
                      <td>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => handleRemovePermission(index)}>Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Exam'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/exams')}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ExamCreate;

