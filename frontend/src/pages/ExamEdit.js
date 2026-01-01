import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const ExamEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [proctors, setProctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [questionForm, setQuestionForm] = useState({
    question_text: '',
    question_type: 'multiple_choice',
    points: 1,
    options: ['', ''],
    correct_answer: ''
  });

  useEffect(() => {
    loadExam();
    fetchProctors();
  }, [id]);

  const fetchProctors = async () => {
    try {
      const res = await axios.get('/api/auth/proctors');
      setProctors(res.data.proctors);
    } catch (err) {
      console.error('Failed to fetch proctors', err);
    }
  };

  const loadExam = async () => {
    try {
      const response = await axios.get(`/api/exams/${id}`);
      setExam(response.data.exam);
      setQuestions(response.data.questions || []);
    } catch (error) {
      setError('Failed to load exam');
    } finally {
      setLoading(false);
    }
  };

  const handleExamUpdate = async (e) => {
    e.preventDefault();
    setError('');

    try {
      await axios.put(`/api/exams/${id}`, exam);
      alert('Exam updated successfully');
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to update exam');
    }
  };

  const handleQuestionSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const questionData = {
        exam_id: id,
        question_text: questionForm.question_text,
        question_type: questionForm.question_type,
        points: questionForm.points,
        options: questionForm.question_type === 'multiple_choice' ? questionForm.options : null,
        correct_answer: questionForm.correct_answer
      };

      if (editingQuestion) {
        await axios.put(`/api/exams/questions/${editingQuestion.id}`, questionData);
      } else {
        await axios.post(`/api/exams/${id}/questions`, questionData);
      }

      setShowQuestionForm(false);
      setEditingQuestion(null);
      setQuestionForm({
        question_text: '',
        question_type: 'multiple_choice',
        points: 1,
        options: ['', ''],
        correct_answer: ''
      });
      loadExam();
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to save question');
    }
  };

  const handleEditQuestion = (question) => {
    setEditingQuestion(question);
    let options = ['', ''];
    if (question.options) {
      if (typeof question.options === 'string') {
        options = JSON.parse(question.options);
      } else {
        options = question.options;
      }
    }
    setQuestionForm({
      question_text: question.question_text,
      question_type: question.question_type,
      points: question.points,
      options: options,
      correct_answer: question.correct_answer
    });
    setShowQuestionForm(true);
  };

  const handleDeleteQuestion = async (questionId) => {
    if (!window.confirm('Are you sure you want to delete this question?')) {
      return;
    }

    try {
      await axios.delete(`/api/exams/questions/${questionId}`);
      loadExam();
    } catch (error) {
      alert('Failed to delete question');
    }
  };

  const addOption = () => {
    setQuestionForm({
      ...questionForm,
      options: [...questionForm.options, '']
    });
  };

  const updateOption = (index, value) => {
    const newOptions = [...questionForm.options];
    newOptions[index] = value;
    setQuestionForm({ ...questionForm, options: newOptions });
  };

  if (loading) {
    return <div className="spinner" />;
  }

  if (!exam) {
    return <div className="container">Exam not found</div>;
  }

  return (
    <div className="container">
      <h1>{user?.role === 'admin' ? 'View' : 'Edit'} Exam: {exam.title}</h1>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <h2 className="card-header">Exam Details</h2>
        <form onSubmit={handleExamUpdate}>
          <div className="form-group">
            <label>Title</label>
            <input
              type="text"
              className="form-control"
              value={exam.title}
              onChange={(e) => setExam({ ...exam, title: e.target.value })}
              disabled={user?.role === 'admin' || (exam.instructor_id !== user?.id && !exam.can_edit)}
            />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea
              className="form-control"
              value={exam.description || ''}
              onChange={(e) => setExam({ ...exam, description: e.target.value })}
              disabled={user?.role === 'admin' || (exam.instructor_id !== user?.id && !exam.can_edit)}
            />
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Duration (minutes)</label>
              <input
                type="number"
                className="form-control"
                value={exam.duration}
                onChange={(e) => setExam({ ...exam, duration: e.target.value })}
                min="1"
                disabled={user?.role === 'admin' || (exam.instructor_id !== user?.id && !exam.can_edit)}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Start Time</label>
              <input
                type="datetime-local"
                className="form-control"
                value={exam.start_time ? exam.start_time.slice(0, 16) : ''}
                onChange={(e) => setExam({ ...exam, start_time: e.target.value })}
                disabled={user?.role === 'admin' || (exam.instructor_id !== user?.id && !exam.can_edit)}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>End Time</label>
              <input
                type="datetime-local"
                className="form-control"
                value={exam.end_time ? exam.end_time.slice(0, 16) : ''}
                onChange={(e) => setExam({ ...exam, end_time: e.target.value })}
                disabled={user?.role === 'admin' || (exam.instructor_id !== user?.id && !exam.can_edit)}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Assigned Proctor</label>
            <select
              className="form-control"
              value={exam.proctor_id || ''}
              onChange={(e) => setExam({ ...exam, proctor_id: e.target.value })}
              disabled={user?.role === 'admin' || (exam.instructor_id !== user?.id && !exam.can_edit)}
            >
              <option value="">Select a Proctor (Optional)</option>
              {proctors.map(proctor => (
                <option key={proctor.id} value={proctor.id}>
                  {proctor.name} ({proctor.email})
                </option>
              ))}
            </select>
          </div>
          {user?.role !== 'admin' && (exam.instructor_id === user?.id || exam.can_edit) && (
            <button type="submit" className="btn btn-primary">Update Exam</button>
          )}
        </form>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 className="card-header" style={{ margin: 0 }}>Questions ({questions.length})</h2>
          {!exam.is_published && user?.role !== 'admin' && (exam.instructor_id === user?.id || exam.can_edit) && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setShowQuestionForm(true);
                setEditingQuestion(null);
                setQuestionForm({
                  question_text: '',
                  question_type: 'multiple_choice',
                  points: 1,
                  options: ['', ''],
                  correct_answer: ''
                });
              }}
            >
              Add Question
            </button>
          )}
        </div>

        {showQuestionForm && (
          <div className="card" style={{ marginBottom: '1rem', backgroundColor: '#f8f9fa' }}>
            <h3>{editingQuestion ? 'Edit' : 'Add'} Question</h3>
            <form onSubmit={handleQuestionSubmit}>
              <div className="form-group">
                <label>Question Text</label>
                <textarea
                  className="form-control"
                  value={questionForm.question_text}
                  onChange={(e) => setQuestionForm({ ...questionForm, question_text: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Question Type</label>
                <select
                  className="form-control"
                  value={questionForm.question_type}
                  onChange={(e) => {
                    const newType = e.target.value;
                    setQuestionForm({
                      ...questionForm,
                      question_type: newType,
                      options: newType === 'multiple_choice' ? ['', ''] : [],
                      correct_answer: ''
                    });
                  }}
                >
                  <option value="multiple_choice">Multiple Choice</option>
                  <option value="true_false">True/False</option>
                  <option value="short_answer">Short Answer</option>
                </select>
              </div>
              <div className="form-group">
                <label>Points</label>
                <input
                  type="number"
                  className="form-control"
                  value={questionForm.points}
                  onChange={(e) => setQuestionForm({ ...questionForm, points: e.target.value })}
                  min="1"
                  required
                />
              </div>

              {questionForm.question_type === 'multiple_choice' && (
                <div className="form-group">
                  <label>Options</label>
                  {questionForm.options.map((option, index) => (
                    <div key={index} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <input
                        type="text"
                        className="form-control"
                        value={option}
                        onChange={(e) => updateOption(index, e.target.value)}
                        placeholder={`Option ${index + 1}`}
                        required
                      />
                      <input
                        type="radio"
                        name="correct_answer"
                        checked={questionForm.correct_answer == index}
                        onChange={() => setQuestionForm({ ...questionForm, correct_answer: index })}
                      />
                      <label>Correct</label>
                    </div>
                  ))}
                  <button type="button" className="btn btn-secondary" onClick={addOption}>
                    Add Option
                  </button>
                </div>
              )}

              {questionForm.question_type === 'true_false' && (
                <div className="form-group">
                  <label>Correct Answer</label>
                  <select
                    className="form-control"
                    value={questionForm.correct_answer}
                    onChange={(e) => setQuestionForm({ ...questionForm, correct_answer: e.target.value })}
                    required
                  >
                    <option value="">Select...</option>
                    <option value="true">True</option>
                    <option value="false">False</option>
                  </select>
                </div>
              )}

              {questionForm.question_type === 'short_answer' && (
                <div className="form-group">
                  <label>Correct Answer</label>
                  <input
                    type="text"
                    className="form-control"
                    value={questionForm.correct_answer}
                    onChange={(e) => setQuestionForm({ ...questionForm, correct_answer: e.target.value })}
                    required
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem' }}>
                <button type="submit" className="btn btn-primary">
                  {editingQuestion ? 'Update' : 'Add'} Question
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowQuestionForm(false);
                    setEditingQuestion(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {questions.length === 0 ? (
          <p>No questions added yet.</p>
        ) : (
          <div>
            {questions.map((question, index) => {
              let options = [];
              if (question.options) {
                if (typeof question.options === 'string') {
                  options = JSON.parse(question.options);
                } else {
                  options = question.options;
                }
              }
              return (
                <div key={question.id} className="card" style={{ marginBottom: '1rem', backgroundColor: '#f8f9fa' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                    <div style={{ flex: 1 }}>
                      <p><strong>Q{index + 1}:</strong> {question.question_text}</p>
                      <p><strong>Type:</strong> {question.question_type.replace('_', ' ')} | <strong>Points:</strong> {question.points}</p>
                      {question.question_type === 'multiple_choice' && options.length > 0 && (
                        <ul style={{ marginLeft: '1.5rem', marginTop: '0.5rem' }}>
                          {options.map((opt, i) => (
                            <li key={i} style={{ color: i == question.correct_answer ? '#27ae60' : 'inherit' }}>
                              {opt} {i == question.correct_answer && '(Correct)'}
                            </li>
                          ))}
                        </ul>
                      )}
                      {question.question_type === 'true_false' && (
                        <p><strong>Correct Answer:</strong> {question.correct_answer}</p>
                      )}
                      {question.question_type === 'short_answer' && (
                        <p><strong>Correct Answer:</strong> {question.correct_answer}</p>
                      )}
                    </div>
                    {!exam.is_published && user?.role !== 'admin' && (exam.instructor_id === user?.id || exam.can_edit) && (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                          onClick={() => handleEditQuestion(question)}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-danger"
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                          onClick={() => handleDeleteQuestion(question.id)}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ExamEdit;

