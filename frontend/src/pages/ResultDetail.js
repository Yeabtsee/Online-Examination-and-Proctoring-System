import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const ResultDetail = () => {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [grading, setGrading] = useState({});

  useEffect(() => {
    loadResult();
  }, [attemptId]);

  const loadResult = async () => {
    try {
      const response = await axios.get(`/api/results/${attemptId}`);
      setResult(response.data);
      
      // Initialize grading state
      const gradingState = {};
      response.data.answers.forEach(answer => {
        gradingState[answer.question_id] = answer.points_earned || 0;
      });
      setGrading(gradingState);
    } catch (error) {
      setError('Failed to load result');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleGradeChange = async (questionId, points) => {
    if (user?.role !== 'instructor' && user?.role !== 'admin') return;

    try {
      await axios.post(`/api/results/${attemptId}/grade`, {
        questionId,
        pointsEarned: parseFloat(points)
      });
      
      setGrading({ ...grading, [questionId]: parseFloat(points) });
      loadResult(); // Reload to get updated totals
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to update grade');
    }
  };

  if (loading) {
    return <div className="spinner" />;
  }

  if (!result) {
    return (
      <div className="container">
        <div className="alert alert-error">Result not found</div>
        <button className="btn btn-secondary" onClick={() => navigate('/results')}>
          Back to Results
        </button>
      </div>
    );
  }

  const percentage = result.attempt.max_score > 0
    ? ((result.attempt.total_score / result.attempt.max_score) * 100).toFixed(1)
    : 0;

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h1>Exam Result: {result.exam.title}</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/results')}>
          Back to Results
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <h2 className="card-header">Attempt Information</h2>
        {result.student && (
          <p><strong>Student:</strong> {result.student.name} ({result.student.email})</p>
        )}
        <p><strong>Started:</strong> {new Date(result.attempt.started_at).toLocaleString()}</p>
        <p><strong>Submitted:</strong> {result.attempt.submitted_at ? new Date(result.attempt.submitted_at).toLocaleString() : 'Not submitted'}</p>
        <p><strong>Status:</strong> {result.attempt.status}</p>
        <p><strong>Score:</strong> <strong style={{ fontSize: '1.25rem' }}>
          {result.attempt.total_score || 0} / {result.attempt.max_score || 0} ({percentage}%)
        </strong></p>
        {result.attempt.is_flagged && (
          <div style={{ marginTop: '1rem', padding: '1rem', backgroundColor: '#fff5f5', border: '1px solid #feb2b2', borderRadius: '4px' }}>
            <p style={{ color: '#c53030', fontWeight: 'bold', marginBottom: '0.5rem' }}>⚠ This attempt has been flagged</p>
            <p><strong>Reason:</strong> {result.attempt.flag_reason}</p>
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="card-header">Questions and Answers</h2>
        {result.questions.map((question, index) => {
          const answer = result.answers.find(a => a.question_id === question.id);
          const options = question.options ? (typeof question.options === 'string' ? JSON.parse(question.options) : question.options) : [];
          const isCorrect = answer?.is_correct;
          const pointsEarned = answer?.points_earned || 0;
          const maxPoints = question.points || 1;

          return (
            <div key={question.id} style={{ marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '1px solid #ecf0f1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.5rem' }}>
                <p><strong>Question {index + 1}:</strong> {question.question_text}</p>
                <span className="badge badge-info">{maxPoints} points</span>
              </div>
              
              <p style={{ marginBottom: '0.5rem' }}>
                <strong>Type:</strong> {question.question_type.replace('_', ' ')}
              </p>

              {question.question_type === 'multiple_choice' && options.length > 0 && (
                <div style={{ marginBottom: '0.5rem' }}>
                  <strong>Options:</strong>
                  <ul style={{ marginLeft: '1.5rem', marginTop: '0.25rem' }}>
                    {options.map((opt, i) => (
                      <li key={i} style={{
                        color: i === parseInt(question.correct_answer) ? '#27ae60' : 'inherit',
                        fontWeight: i === parseInt(question.correct_answer) ? 'bold' : 'normal'
                      }}>
                        {opt} {i === parseInt(question.correct_answer) && '(Correct)'}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {question.question_type === 'true_false' && (
                <p style={{ marginBottom: '0.5rem' }}>
                  <strong>Correct Answer:</strong> {question.correct_answer}
                </p>
              )}

              {question.question_type === 'short_answer' && (
                <p style={{ marginBottom: '0.5rem' }}>
                  <strong>Correct Answer:</strong> {question.correct_answer}
                </p>
              )}

              <div style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: '#f8f9fa', borderRadius: '4px' }}>
                <p><strong>Student Answer:</strong></p>
                {question.question_type === 'multiple_choice' && options.length > 0 && (
                  <p>{answer && answer.answer_text !== '' && answer.answer_text !== null
                    ? options[parseInt(answer.answer_text)] || 'No answer'
                    : 'No answer'}</p>
                )}
                {question.question_type === 'true_false' && (
                  <p>{answer?.answer_text || 'No answer'}</p>
                )}
                {question.question_type === 'short_answer' && (
                  <p>{answer?.answer_text || 'No answer'}</p>
                )}
              </div>

              <div style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  {isCorrect !== null && (
                    <span className={`badge ${isCorrect ? 'badge-success' : 'badge-danger'}`}>
                      {isCorrect ? 'Correct' : 'Incorrect'}
                    </span>
                  )}
                  <span style={{ marginLeft: '0.5rem' }}>
                    Points: {pointsEarned} / {maxPoints}
                  </span>
                </div>
                
                {(user?.role === 'instructor' || user?.role === 'admin') && question.question_type === 'short_answer' && (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <label>Grade:</label>
                    <input
                      type="number"
                      min="0"
                      max={maxPoints}
                      step="0.5"
                      value={grading[question.id] || 0}
                      onChange={(e) => handleGradeChange(question.id, e.target.value)}
                      style={{ width: '80px', padding: '0.25rem' }}
                    />
                    <span>/ {maxPoints}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ResultDetail;

