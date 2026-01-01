import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const ProctorMonitor = () => {
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [events, setEvents] = useState([]);
  const [flagReason, setFlagReason] = useState('');
  const [isFlagging, setIsFlagging] = useState(false);

  const fetchAttempts = useCallback(async () => {
    try {
      const res = await axios.get('/api/proctoring/live');
      setAttempts(res.data.attempts);
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch live attempts');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAttempts();
    const interval = setInterval(fetchAttempts, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, [fetchAttempts]);

  const fetchEvents = async (attemptId) => {
    try {
      const res = await axios.get(`/api/proctoring/events/${attemptId}`);
      setEvents(res.data.events);
      setSelectedAttempt(attempts.find(a => a.id === attemptId));
    } catch (err) {
      console.error('Failed to fetch events', err);
    }
  };

  const handleFlag = async () => {
    if (!flagReason) return;
    setIsFlagging(true);
    try {
      await axios.post('/api/proctoring/flag', {
        attemptId: selectedAttempt.id,
        reason: flagReason
      });
      setFlagReason('');
      setIsFlagging(false);
      setSelectedAttempt(null);
      fetchAttempts();
      alert('Attempt flagged successfully');
    } catch (err) {
      setError('Failed to flag attempt');
      setIsFlagging(false);
    }
  };

  if (loading) return <div className="container"><p>Loading live sessions...</p></div>;

  return (
    <div className="container">
      <h1 className="page-title">Live Exam Monitoring</h1>
      
      {error && <div className="alert alert-error">{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: selectedAttempt ? '1fr 1fr' : '1fr', gap: '2rem' }}>
        <div className="card">
          <h3 className="card-header">Active Sessions ({attempts.length})</h3>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Exam</th>
                  <th>Started At</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map(attempt => (
                  <tr key={attempt.id} style={{ backgroundColor: attempt.is_flagged ? '#fff5f5' : 'transparent' }}>
                    <td>
                      <div><strong>{attempt.student_name}</strong></div>
                      <div style={{ fontSize: '0.8rem', color: '#666' }}>{attempt.student_email}</div>
                    </td>
                    <td>{attempt.exam_title}</td>
                    <td>{new Date(attempt.started_at).toLocaleTimeString()}</td>
                    <td>
                      <span className={`badge badge-${attempt.is_flagged ? 'error' : 'success'}`}>
                        {attempt.is_flagged ? 'Flagged' : 'Active'}
                      </span>
                    </td>
                    <td>
                      <button 
                        className="btn btn-primary btn-sm"
                        onClick={() => fetchEvents(attempt.id)}
                      >
                        Monitor
                      </button>
                    </td>
                  </tr>
                ))}
                {attempts.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center' }}>No active exam sessions</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selectedAttempt && (
          <div className="card">
            <h3 className="card-header">
              Monitoring: {selectedAttempt.student_name}
              <button 
                style={{ float: 'right', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem' }}
                onClick={() => setSelectedAttempt(null)}
              >
                ×
              </button>
            </h3>
            
            <div style={{ padding: '1rem' }}>
              <h4>Recent Snapshots</h4>
              <div style={{ display: 'flex', gap: '1rem', overflowX: 'auto', padding: '1rem 0' }}>
                {events.filter(e => e.event_type === 'snapshot').reverse().slice(0, 5).map(event => {
                  const data = JSON.parse(event.event_data);
                  return (
                    <div key={event.id} style={{ minWidth: '150px' }}>
                      <img 
                        src={`/${data.snapshot_path}`} 
                        alt="Snapshot" 
                        style={{ width: '100%', borderRadius: '8px', border: '1px solid #ddd' }}
                        onError={(e) => e.target.src = 'https://via.placeholder.com/150?text=No+Image'}
                      />
                      <div style={{ fontSize: '0.7rem', textAlign: 'center', marginTop: '0.5rem' }}>
                        {new Date(event.created_at).toLocaleTimeString()}
                      </div>
                    </div>
                  );
                })}
                {events.filter(e => e.event_type === 'snapshot').length === 0 && (
                  <p style={{ color: '#666', fontSize: '0.9rem' }}>No snapshots available</p>
                )}
              </div>

              <h4>Proctoring Events</h4>
              <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #eee', borderRadius: '8px', padding: '0.5rem' }}>
                {events.filter(e => e.event_type !== 'snapshot').reverse().map(event => (
                  <div key={event.id} style={{ padding: '0.5rem', borderBottom: '1px solid #f9f9f9', fontSize: '0.9rem' }}>
                    <span style={{ color: '#e53e3e', fontWeight: 'bold' }}>[{event.event_type.replace('_', ' ').toUpperCase()}]</span>
                    <span style={{ marginLeft: '0.5rem', color: '#666' }}>{new Date(event.created_at).toLocaleTimeString()}</span>
                  </div>
                ))}
                {events.filter(e => e.event_type !== 'snapshot').length === 0 && (
                  <p style={{ color: '#666', fontSize: '0.9rem', textAlign: 'center' }}>No suspicious events detected</p>
                )}
              </div>

              <div style={{ marginTop: '2rem', padding: '1rem', backgroundColor: '#fff5f5', borderRadius: '8px', border: '1px solid #feb2b2' }}>
                <h4>Flag Attempt</h4>
                <textarea 
                  className="form-control"
                  placeholder="Reason for flagging..."
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  style={{ marginBottom: '1rem' }}
                />
                <button 
                  className="btn btn-error" 
                  onClick={handleFlag}
                  disabled={isFlagging || !flagReason}
                  style={{ width: '100%' }}
                >
                  {isFlagging ? 'Flagging...' : 'Flag Suspicious Activity'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProctorMonitor;
