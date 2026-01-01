import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const ExamList = () => {
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadExams();
  }, []);

  const loadExams = async () => {
    try {
      const response = await axios.get('/api/exams');
      setExams(response.data.exams);
    } catch (error) {
      setError('Failed to load exams');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this exam?')) {
      return;
    }

    try {
      await axios.delete(`/api/exams/${id}`);
      loadExams();
    } catch (error) {
      alert('Failed to delete exam');
    }
  };

  const handlePublish = async (id) => {
    try {
      await axios.post(`/api/exams/${id}/publish`);
      loadExams();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to publish exam');
    }
  };

  if (loading) {
    return <div className="spinner" />;
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h1>Exams</h1>
        {user?.role === 'instructor' && (
          <Link to="/exams/create" className="btn btn-primary">Create Exam</Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {exams.length === 0 ? (
        <div className="card">
          <p>No exams found.</p>
        </div>
      ) : (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Instructor</th>
                <th>Duration</th>
                <th>Start Time</th>
                <th>End Time</th>
                {user?.role === 'student' && <th>Status</th>}
                {(user?.role === 'instructor' || user?.role === 'admin') && (
                  <>
                    <th>Published</th>
                    <th>Questions</th>
                    <th>Attempts</th>
                    <th>Actions</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {exams.map((exam) => (
                <tr key={exam.id}>
                  <td>
                    {user?.role === 'student' ? (
                      <Link to={`/exams/${exam.id}/take`}>{exam.title}</Link>
                    ) : (
                      <Link to={`/exams/${exam.id}/edit`}>{exam.title}</Link>
                    )}
                  </td>
                  <td>{exam.instructor_name}</td>
                  <td>{exam.duration} minutes</td>
                  <td>{new Date(exam.start_time).toLocaleString()}</td>
                  <td>{new Date(exam.end_time).toLocaleString()}</td>
                  {user?.role === 'student' && (
                    <td>
                      {exam.attempt_count > 0 ? (
                        <span className="badge badge-info">Attempted</span>
                      ) : (
                        <span className="badge badge-success">Available</span>
                      )}
                    </td>
                  )}
                  {(user?.role === 'instructor' || user?.role === 'admin') && (
                    <>
                      <td>
                        {exam.is_published ? (
                          <span className="badge badge-success">Published</span>
                        ) : (
                          <span className="badge badge-warning">Draft</span>
                        )}
                      </td>
                      <td>{exam.question_count || 0}</td>
                      <td>{exam.attempt_count || 0}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <Link
                            to={`/exams/${exam.id}/edit`}
                            className="btn btn-secondary"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                          >
                            {user?.role === 'admin' || (exam.instructor_id !== user?.id && !exam.can_edit) ? 'View' : 'Edit'}
                          </Link>
                          {!exam.is_published && user?.role !== 'admin' && (exam.instructor_id === user?.id || exam.can_publish) && (
                            <button
                              onClick={() => handlePublish(exam.id)}
                              className="btn btn-success"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                            >
                              Publish
                            </button>
                          )}
                          {exam.attempt_count === 0 && user?.role !== 'admin' && exam.instructor_id === user?.id && (
                            <button
                              onClick={() => handleDelete(exam.id)}
                              className="btn btn-danger"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        {exam.instructor_id !== user?.id && user?.role === 'instructor' && (
                          <div style={{ marginTop: '0.25rem' }}>
                            <span className="badge badge-student">View</span>
                            {exam.can_edit && <span className="badge badge-instructor">Edit</span>}
                            {exam.can_publish && <span className="badge badge-admin">Publish</span>}
                          </div>
                        )}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ExamList;

