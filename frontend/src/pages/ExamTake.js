import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const ExamTake = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // Proctoring state
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [stream, setStream] = useState(null);
  const videoRef = useRef(null);
  const snapshotIntervalRef = useRef(null);
  const eventCheckIntervalRef = useRef(null);
  const [proctoringReady, setProctoringReady] = useState(false);

  useEffect(() => {
    startExam();
    return () => {
      cleanup();
    };
  }, [id]);

  useEffect(() => {
    if (attempt && timeRemaining > 0) {
      const timer = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [attempt, timeRemaining]);

  const cleanup = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    if (snapshotIntervalRef.current) {
      clearInterval(snapshotIntervalRef.current);
    }
    if (eventCheckIntervalRef.current) {
      clearInterval(eventCheckIntervalRef.current);
    }
  };

  const startExam = async () => {
    try {
      const response = await axios.post(`/api/attempts/exams/${id}/start`);
      setExam(response.data.exam);
      setAttempt(response.data.attempt);
      setQuestions(response.data.questions);
      
      // Initialize answers
      const initialAnswers = {};
      response.data.questions.forEach(q => {
        const existingAnswer = response.data.answers?.find(a => a.question_id === q.id);
        initialAnswers[q.id] = existingAnswer?.answer_text || '';
      });
      setAnswers(initialAnswers);
      
      setTimeRemaining(response.data.timeRemaining);
      setLoading(false);
      
      // Request camera access
      requestCameraAccess();
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to start exam');
      setLoading(false);
    }
  };

  const requestCameraAccess = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });
      
      setStream(mediaStream);
      setCameraEnabled(true);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      
      setProctoringReady(true);
      
      // Start periodic snapshots
      startProctoring();
    } catch (error) {
      console.error('Camera access denied:', error);
      setCameraEnabled(false);
      // Log camera disabled event
      if (attempt) {
        logProctoringEvent('camera_disabled', { reason: error.message });
      }
    }
  };

  const startProctoring = () => {
    if (!attempt) return;

    // Take snapshot every 30 seconds
    snapshotIntervalRef.current = setInterval(() => {
      takeSnapshot();
    }, 30000);

    // Check for tab/window switching
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
  };

  const handleVisibilityChange = () => {
    if (document.hidden) {
      logProctoringEvent('page_visibility', { hidden: true });
    }
  };

  const handleWindowBlur = () => {
    logProctoringEvent('window_blur', {});
  };

  const handleWindowFocus = () => {
    // Window regained focus
  };

  const takeSnapshot = () => {
    if (!videoRef.current || !cameraEnabled) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0);

    canvas.toBlob((blob) => {
      const formData = new FormData();
      formData.append('snapshot', blob, 'snapshot.jpg');
      formData.append('attemptId', attempt.id);
      formData.append('eventType', 'snapshot');

      axios.post('/api/proctoring/snapshot', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      }).catch(err => console.error('Failed to upload snapshot:', err));
    }, 'image/jpeg', 0.8);
  };

  const logProctoringEvent = async (eventType, eventData) => {
    if (!attempt) return;

    try {
      await axios.post('/api/proctoring/event', {
        attemptId: attempt.id,
        eventType,
        eventData
      });
    } catch (error) {
      console.error('Failed to log proctoring event:', error);
    }
  };

  const handleAnswerChange = async (questionId, value) => {
    const newAnswers = { ...answers, [questionId]: value };
    setAnswers(newAnswers);

    // Auto-save answer
    try {
      await axios.post('/api/attempts/save-answer', {
        attemptId: attempt.id,
        questionId,
        answerText: value
      });
    } catch (error) {
      console.error('Failed to save answer:', error);
    }
  };

  const handleSubmit = async () => {
    if (!window.confirm('Are you sure you want to submit the exam? This action cannot be undone.')) {
      return;
    }

    setSubmitting(true);
    try {
      await axios.post(`/api/attempts/${attempt.id}/submit`, {
        timeRemaining
      });
      cleanup();
      navigate(`/results/${attempt.id}`);
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to submit exam');
      setSubmitting(false);
    }
  };

  const handleAutoSubmit = async () => {
    setSubmitting(true);
    try {
      await axios.post(`/api/attempts/${attempt.id}/submit`, {
        timeRemaining: 0
      });
      cleanup();
      navigate(`/results/${attempt.id}`);
    } catch (error) {
      console.error('Auto-submit failed:', error);
    }
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return <div className="spinner" />;
  }

  if (error && !attempt) {
    return (
      <div className="container">
        <div className="alert alert-error">{error}</div>
        <button className="btn btn-secondary" onClick={() => navigate('/exams')}>
          Back to Exams
        </button>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h1>{exam?.title}</h1>
        <div className={`timer ${timeRemaining < 300 ? 'danger' : timeRemaining < 600 ? 'warning' : ''}`}>
          Time Remaining: {formatTime(timeRemaining)}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {!cameraEnabled && (
        <div className="alert alert-warning">
          Camera access is required for proctoring. Please enable camera access.
        </div>
      )}

      <div style={{ display: 'flex', gap: '1rem' }}>
        <div style={{ flex: 1 }}>
          <div className="card">
            <h2 className="card-header">Questions</h2>
            {questions.map((question, index) => {
              const questionAnswer = answers[question.id] || '';
              const options = question.options ? (typeof question.options === 'string' ? JSON.parse(question.options) : question.options) : [];

              return (
                <div key={question.id} style={{ marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '1px solid #ecf0f1' }}>
                  <p><strong>Question {index + 1}:</strong> {question.question_text} ({question.points} points)</p>
                  
                  {question.question_type === 'multiple_choice' && (
                    <div style={{ marginTop: '0.5rem' }}>
                      {options.map((option, optIndex) => (
                        <label key={optIndex} style={{ display: 'block', marginBottom: '0.5rem', cursor: 'pointer' }}>
                          <input
                            type="radio"
                            name={`question-${question.id}`}
                            value={optIndex}
                            checked={questionAnswer === optIndex.toString()}
                            onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                          />
                          <span style={{ marginLeft: '0.5rem' }}>{option}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {question.question_type === 'true_false' && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <label style={{ display: 'block', marginBottom: '0.5rem', cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name={`question-${question.id}`}
                          value="true"
                          checked={questionAnswer === 'true'}
                          onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                        />
                        <span style={{ marginLeft: '0.5rem' }}>True</span>
                      </label>
                      <label style={{ display: 'block', cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name={`question-${question.id}`}
                          value="false"
                          checked={questionAnswer === 'false'}
                          onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                        />
                        <span style={{ marginLeft: '0.5rem' }}>False</span>
                      </label>
                    </div>
                  )}

                  {question.question_type === 'short_answer' && (
                    <textarea
                      className="form-control"
                      style={{ marginTop: '0.5rem' }}
                      value={questionAnswer}
                      onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                      placeholder="Type your answer here..."
                      rows="3"
                    />
                  )}
                </div>
              );
            })}

            <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
              <button
                className="btn btn-success"
                onClick={handleSubmit}
                disabled={submitting}
              >
                {submitting ? 'Submitting...' : 'Submit Exam'}
              </button>
            </div>
          </div>
        </div>

        <div style={{ width: '300px' }}>
          <div className="card">
            <h3 className="card-header">Proctoring</h3>
            {cameraEnabled ? (
              <div>
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  style={{ width: '100%', borderRadius: '4px', marginBottom: '0.5rem' }}
                />
                <p style={{ fontSize: '0.875rem', color: '#27ae60' }}>
                  ✓ Camera active
                </p>
              </div>
            ) : (
              <p style={{ fontSize: '0.875rem', color: '#e74c3c' }}>
                  ⚠ Camera not available
              </p>
            )}
            <p style={{ fontSize: '0.75rem', color: '#7f8c8d', marginTop: '0.5rem' }}>
              Your exam session is being monitored. Do not switch tabs or close this window.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExamTake;

