import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Results = () => {
  const { user } = useAuth();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadResults();
  }, []);

  const loadResults = async () => {
    try {
      const response = await axios.get('/api/results');
      setResults(response.data.results);
    } catch (error) {
      setError('Failed to load results');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'submitted':
        return <span className="badge badge-success">Submitted</span>;
      case 'auto_submitted':
        return <span className="badge badge-warning">Auto-Submitted</span>;
      case 'in_progress':
        return <span className="badge badge-info">In Progress</span>;
      default:
        return <span className="badge badge-secondary">{status}</span>;
    }
  };

  if (loading) {
    return <div className="spinner" />;
  }

  return (
    <div className="container">
      <h1>Results</h1>

      {error && <div className="alert alert-error">{error}</div>}

      {results.length === 0 ? (
        <div className="card">
          <p>No results found.</p>
        </div>
      ) : (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>Exam</th>
                {user?.role !== 'student' && <th>Student</th>}
                <th>Started</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Score</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {results.map((result) => {
                const percentage = result.max_score > 0
                  ? ((result.total_score / result.max_score) * 100).toFixed(1)
                  : 0;

                return (
                  <tr key={result.id}>
                    <td>{result.exam_title || 'N/A'}</td>
                    {user?.role !== 'student' && (
                      <td>
                        {result.student_name || result.student_email || 'N/A'}
                      </td>
                    )}
                    <td>{new Date(result.started_at).toLocaleString()}</td>
                    <td>
                      {result.submitted_at
                        ? new Date(result.submitted_at).toLocaleString()
                        : '-'}
                    </td>
                    <td>{getStatusBadge(result.status)}</td>
                    <td>
                      {result.status !== 'in_progress' ? (
                        <strong>
                          {result.total_score || 0} / {result.max_score || 0} ({percentage}%)
                        </strong>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <Link
                        to={`/results/${result.id}`}
                        className="btn btn-primary"
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Results;

