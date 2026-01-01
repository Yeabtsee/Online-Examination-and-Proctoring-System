import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

const ManagePermissions = () => {
  const [givenPermissions, setGivenPermissions] = useState([]);
  const [receivedPermissions, setReceivedPermissions] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    exam_id: '',
    email: '',
    can_view: true,
    can_edit: false,
    can_publish: false
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [examsRes, receivedRes] = await Promise.all([
        axios.get('/api/exams'),
        axios.get('/api/exams/permissions/received')
      ]);
      
      // Only exams owned by the instructor
      const ownedExams = examsRes.data.exams.filter(e => !e.can_view);
      setExams(ownedExams);
      setReceivedPermissions(receivedRes.data.permissions);

      if (ownedExams.length > 0) {
        // Fetch permissions for the first exam by default if any
        const firstExamId = ownedExams[0].id;
        setFormData(prev => ({ ...prev, exam_id: firstExamId }));
        fetchGivenPermissions(firstExamId);
      }
    } catch (err) {
      setError('Failed to fetch data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGivenPermissions = async (examId) => {
    try {
      const res = await axios.get(`/api/exams/${examId}/permissions`);
      setGivenPermissions(res.data.permissions);
    } catch (err) {
      console.error('Failed to fetch given permissions', err);
    }
  };

  const handleExamChange = (e) => {
    const examId = e.target.value;
    setFormData({ ...formData, exam_id: examId });
    fetchGivenPermissions(examId);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleAddPermission = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await axios.post('/api/exams/permissions', formData);
      setSuccess('Permission granted successfully');
      fetchGivenPermissions(formData.exam_id);
      setFormData({ ...formData, email: '', can_edit: false, can_publish: false });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to grant permission');
    }
  };

  const handleRemovePermission = async (userId) => {
    if (!window.confirm('Are you sure you want to remove this permission?')) return;
    try {
      await axios.delete('/api/exams/permissions', {
        data: { exam_id: formData.exam_id, user_id: userId }
      });
      setSuccess('Permission removed successfully');
      fetchGivenPermissions(formData.exam_id);
    } catch (err) {
      setError('Failed to remove permission');
    }
  };

  if (loading) return <div className="spinner" />;

  return (
    <div className="container">
      <h1>Manage Permissions</h1>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid">
        <div className="card">
          <h3 className="card-header">Grant Permission</h3>
          <form onSubmit={handleAddPermission}>
            <div className="form-group">
              <label>Select Exam</label>
              <select 
                className="form-control" 
                name="exam_id" 
                value={formData.exam_id} 
                onChange={handleExamChange}
                required
              >
                <option value="">-- Select an Exam --</option>
                {exams.map(exam => (
                  <option key={exam.id} value={exam.id}>{exam.title}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Instructor Email</label>
              <input
                type="email"
                className="form-control"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="Enter instructor email"
                required
              />
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  name="can_view"
                  checked={formData.can_view}
                  disabled
                />
                Can View (Required)
              </label>
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  name="can_edit"
                  checked={formData.can_edit}
                  onChange={handleInputChange}
                />
                Can Edit
              </label>
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  name="can_publish"
                  checked={formData.can_publish}
                  onChange={handleInputChange}
                />
                Can Publish
              </label>
            </div>
            <button type="submit" className="btn btn-primary">Grant Permission</button>
          </form>

          <h4 style={{ marginTop: '2rem' }}>Permissions Given for this Exam</h4>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Permissions</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {givenPermissions.length === 0 ? (
                  <tr><td colSpan="4" style={{ textAlign: 'center' }}>No permissions given yet.</td></tr>
                ) : (
                  givenPermissions.map(p => (
                    <tr key={p.user_id}>
                      <td>{p.name}</td>
                      <td>{p.email}</td>
                      <td>
                        {p.can_view && <span className="badge badge-student">View</span>}
                        {p.can_edit && <span className="badge badge-instructor">Edit</span>}
                        {p.can_publish && <span className="badge badge-admin">Publish</span>}
                      </td>
                      <td>
                        <button 
                          className="btn btn-sm btn-danger" 
                          onClick={() => handleRemovePermission(p.user_id)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="card-header">Permissions Received</h3>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Exam Title</th>
                  <th>Owner</th>
                  <th>Permissions</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {receivedPermissions.length === 0 ? (
                  <tr><td colSpan="4" style={{ textAlign: 'center' }}>No permissions received yet.</td></tr>
                ) : (
                  receivedPermissions.map(p => (
                    <tr key={p.id}>
                      <td>{p.exam_title}</td>
                      <td>{p.owner_name}</td>
                      <td>
                        {p.can_view && <span className="badge badge-student">View</span>}
                        {p.can_edit && <span className="badge badge-instructor">Edit</span>}
                        {p.can_publish && <span className="badge badge-admin">Publish</span>}
                      </td>
                      <td>
                        <Link to={`/exams`} className="btn btn-sm btn-secondary">Go to Exams</Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ManagePermissions;
