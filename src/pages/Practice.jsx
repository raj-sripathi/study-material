import { useState } from 'react';
import { Link } from 'react-router-dom';
import FormattedText from '../components/FormattedText';

export default function Practice({ hasNotes }) {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [topic, setTopic] = useState('all');
  const [count, setCount] = useState(5);
  const [showHints, setShowHints] = useState({});
  const [showSolutions, setShowSolutions] = useState({});
  const [answers, setAnswers] = useState({});
  const [feedback, setFeedback] = useState({});
  const [checking, setChecking] = useState({});

  async function generateProblems() {
    setLoading(true);
    setError('');
    setProblems([]);
    setShowHints({});
    setShowSolutions({});
    setAnswers({});
    setFeedback({});

    try {
      const res = await fetch('/api/generate-problems', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ difficulty, topic, count }),
      });
      if (!res.ok) throw new Error('Failed to generate problems');
      const data = await res.json();
      setProblems(data.problems);
    } catch (err) {
      setError(err.message || 'Something went wrong. Make sure the server is running.');
    } finally {
      setLoading(false);
    }
  }

  async function checkAnswer(problem) {
    const userAnswer = answers[problem.id];
    if (!userAnswer?.trim()) return;

    setChecking((prev) => ({ ...prev, [problem.id]: true }));
    try {
      const res = await fetch('/api/check-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: problem.question, userAnswer }),
      });
      if (!res.ok) throw new Error('Failed to check answer');
      const data = await res.json();
      setFeedback((prev) => ({ ...prev, [problem.id]: data }));
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [problem.id]: { correct: false, feedback: 'Could not check answer. See the solution instead.' },
      }));
    } finally {
      setChecking((prev) => ({ ...prev, [problem.id]: false }));
    }
  }

  if (!hasNotes) {
    return (
      <div className="page">
        <h1 className="page-title">Practice Problems</h1>
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <h2 style={{ marginBottom: '0.75rem' }}>Upload notes first</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            Upload your math notes so Claude can generate practice problems based on your topics.
          </p>
          <Link to="/" className="btn btn-primary" style={{ textDecoration: 'none' }}>Upload Notes</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <h1 className="page-title">Practice Problems</h1>
      <p className="page-subtitle">Generate new problems powered by Claude AI</p>

      <div className="controls-bar">
        <input
          className="input"
          style={{ maxWidth: '250px' }}
          placeholder="Topic filter (or leave blank for all)"
          value={topic === 'all' ? '' : topic}
          onChange={(e) => setTopic(e.target.value || 'all')}
        />

        <select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>

        <select className="select" value={count} onChange={(e) => setCount(Number(e.target.value))}>
          {[3, 5, 8, 10].map((n) => (
            <option key={n} value={n}>{n} problems</option>
          ))}
        </select>

        <button className="btn btn-primary" onClick={generateProblems} disabled={loading}>
          {loading ? 'Generating...' : 'Generate Problems'}
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {loading && (
        <div className="loading">
          <div className="spinner" />
          <p>Claude is creating your problems...</p>
        </div>
      )}

      {problems.map((problem) => (
        <div key={problem.id} className="problem-card">
          <div className="problem-number">Problem {problem.id}</div>
          {problem.topic && <span className="problem-topic">{problem.topic}</span>}
          <div className="problem-question">{problem.question}</div>

          <div className="answer-section">
            <input
              className="input"
              placeholder="Type your answer..."
              value={answers[problem.id] || ''}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [problem.id]: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && checkAnswer(problem)}
            />
            <button
              className="btn btn-primary"
              onClick={() => checkAnswer(problem)}
              disabled={checking[problem.id] || !answers[problem.id]?.trim()}
            >
              {checking[problem.id] ? '...' : 'Check'}
            </button>
          </div>

          {feedback[problem.id] && (
            <div className={feedback[problem.id].correct ? 'feedback-correct' : 'feedback-incorrect'}>
              {feedback[problem.id].correct ? '✓ ' : '✗ '}
              <FormattedText text={feedback[problem.id].feedback} />
              {feedback[problem.id].correctAnswer && (
                <div style={{ marginTop: '0.5rem' }}>
                  <strong>Correct answer:</strong> {feedback[problem.id].correctAnswer}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
            <button
              className="btn btn-secondary"
              onClick={() => setShowHints((prev) => ({ ...prev, [problem.id]: !prev[problem.id] }))}
            >
              {showHints[problem.id] ? 'Hide Hint' : 'Show Hint'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setShowSolutions((prev) => ({ ...prev, [problem.id]: !prev[problem.id] }))}
            >
              {showSolutions[problem.id] ? 'Hide Solution' : 'Show Solution'}
            </button>
          </div>

          {showHints[problem.id] && problem.hint && (
            <div className="hint-text">{problem.hint}</div>
          )}
          {showSolutions[problem.id] && (
            <div className="solution-text">
              <strong>Solution:</strong> <FormattedText text={problem.solution} />
              {problem.answer && (
                <div style={{ marginTop: '0.5rem' }}>
                  <strong>Answer:</strong> {problem.answer}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
