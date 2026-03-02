import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import FormattedText from '../components/FormattedText';

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function Quiz({ hasNotes }) {
  const [phase, setPhase] = useState('setup'); // setup | loading | active | review
  const [questions, setQuestions] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState({});
  const [confirmed, setConfirmed] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalTime, setTotalTime] = useState(0);
  const [error, setError] = useState('');

  // Setup form
  const [questionCount, setQuestionCount] = useState(10);
  const [difficulty, setDifficulty] = useState('medium');
  const [minutes, setMinutes] = useState(15);

  const timerRef = useRef(null);

  const finishQuiz = useCallback(() => {
    clearInterval(timerRef.current);
    setPhase('review');
  }, []);

  useEffect(() => {
    if (phase === 'active' && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setPhase('review');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timerRef.current);
    }
  }, [phase]);

  async function startQuiz() {
    setPhase('loading');
    setError('');

    try {
      const res = await fetch('/api/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionCount, difficulty }),
      });
      if (!res.ok) throw new Error('Failed to generate quiz');
      const data = await res.json();
      setQuestions(data.quiz);
      setCurrentQ(0);
      setSelected({});
      setConfirmed({});
      const secs = minutes * 60;
      setTimeLeft(secs);
      setTotalTime(secs);
      setPhase('active');
    } catch (err) {
      setError(err.message || 'Something went wrong');
      setPhase('setup');
    }
  }

  function selectOption(qIndex, optIndex) {
    if (confirmed[qIndex] !== undefined) return;
    setSelected((prev) => ({ ...prev, [qIndex]: optIndex }));
  }

  function confirmAnswer(qIndex) {
    if (selected[qIndex] === undefined) return;
    setConfirmed((prev) => ({ ...prev, [qIndex]: selected[qIndex] }));
    // Auto-advance after a short delay
    if (qIndex < questions.length - 1) {
      setTimeout(() => setCurrentQ(qIndex + 1), 800);
    }
  }

  // Results calculation
  const score = questions.reduce((acc, q, i) => {
    return acc + (confirmed[i] === q.correctIndex ? 1 : 0);
  }, 0);
  const answeredCount = Object.keys(confirmed).length;
  const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
  const timeUsed = totalTime - timeLeft;

  if (!hasNotes && phase === 'setup') {
    return (
      <div className="page">
        <h1 className="page-title">Timed Quiz</h1>
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <h2 style={{ marginBottom: '0.75rem' }}>Upload notes first</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            Upload your math notes so Claude can generate quiz questions based on your topics.
          </p>
          <Link to="/" className="btn btn-primary" style={{ textDecoration: 'none' }}>Upload Notes</Link>
        </div>
      </div>
    );
  }

  if (phase === 'setup') {
    return (
      <div className="page">
        <h1 className="page-title">Timed Quiz</h1>
        <p className="page-subtitle">Test your knowledge under time pressure</p>

        <div className="quiz-setup card">
          <h2 className="card-title">Quiz Settings</h2>

          <div className="form-group">
            <label>Number of questions</label>
            <select className="select" value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))}>
              {[5, 8, 10, 15, 20].map((n) => (
                <option key={n} value={n}>{n} questions</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Difficulty</label>
            <select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          <div className="form-group">
            <label>Time limit</label>
            <select className="select" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[5, 10, 15, 20, 30, 45, 60].map((n) => (
                <option key={n} value={n}>{n} minutes</option>
              ))}
            </select>
          </div>

          {error && <div className="error-message">{error}</div>}

          <button className="btn btn-primary" onClick={startQuiz} style={{ marginTop: '0.5rem', width: '100%', justifyContent: 'center' }}>
            Start Quiz
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'loading') {
    return (
      <div className="page">
        <div className="loading" style={{ minHeight: '50vh' }}>
          <div className="spinner" />
          <p>Claude is preparing your quiz...</p>
          <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>This may take a few seconds</p>
        </div>
      </div>
    );
  }

  if (phase === 'review') {
    const scoreClass = percentage >= 80 ? 'great' : percentage >= 60 ? 'ok' : 'poor';

    return (
      <div className="page">
        <h1 className="page-title">Quiz Results</h1>

        <div className="results-card">
          <div className={`score-circle ${scoreClass}`}>
            {percentage}%
            <small>{score}/{questions.length}</small>
          </div>

          <div className="results-stats">
            <div className="stat">
              <div className="stat-value" style={{ color: 'var(--success)' }}>{score}</div>
              <div className="stat-label">Correct</div>
            </div>
            <div className="stat">
              <div className="stat-value" style={{ color: 'var(--danger)' }}>{answeredCount - score}</div>
              <div className="stat-label">Incorrect</div>
            </div>
            <div className="stat">
              <div className="stat-value">{questions.length - answeredCount}</div>
              <div className="stat-label">Unanswered</div>
            </div>
            <div className="stat">
              <div className="stat-value">{formatTime(timeUsed)}</div>
              <div className="stat-label">Time used</div>
            </div>
          </div>

          <button className="btn btn-primary" onClick={() => setPhase('setup')} style={{ marginTop: '1rem' }}>
            Take Another Quiz
          </button>
        </div>

        <div className="review-list">
          <h2 style={{ margin: '1.5rem 0 1rem' }}>Review Answers</h2>
          {questions.map((q, i) => {
            const wasCorrect = confirmed[i] === q.correctIndex;
            const wasAnswered = confirmed[i] !== undefined;
            return (
              <div key={i} className={`review-item ${wasAnswered ? (wasCorrect ? 'correct' : 'incorrect') : ''}`}>
                <div className="problem-number">Question {i + 1}</div>
                <div className="problem-question">{q.question}</div>
                <div className="options-list" style={{ marginTop: '0.75rem' }}>
                  {q.options.map((opt, oi) => {
                    let className = 'option-btn';
                    if (oi === q.correctIndex) className += ' correct';
                    else if (oi === confirmed[i] && oi !== q.correctIndex) className += ' incorrect';
                    return (
                      <div key={oi} className={className} style={{ cursor: 'default' }}>
                        <span className="option-label">{'ABCD'[oi]}</span>
                        {opt}
                        {oi === q.correctIndex && ' ✓'}
                        {oi === confirmed[i] && oi !== q.correctIndex && ' (your answer)'}
                      </div>
                    );
                  })}
                </div>
                {q.explanation && (
                  <div className="solution-text" style={{ marginTop: '0.75rem' }}>
                    <strong>Explanation:</strong> <FormattedText text={q.explanation} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Active quiz
  const q = questions[currentQ];
  const timerClass = timeLeft <= 60 ? 'danger' : timeLeft <= 180 ? 'warning' : '';

  return (
    <div className="page">
      <div className="quiz-header">
        <div>
          <div className="quiz-progress">
            Question {currentQ + 1} of {questions.length} — {answeredCount} answered
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
          </div>
        </div>
        <div className={`timer ${timerClass}`}>{formatTime(timeLeft)}</div>
        <button className="btn btn-danger" onClick={finishQuiz}>Finish Quiz</button>
      </div>

      <div className="quiz-question">
        <h3>
          <span style={{ color: 'var(--text-muted)', marginRight: '0.5rem' }}>Q{currentQ + 1}.</span>
          {q.question}
        </h3>

        <div className="options-list">
          {q.options.map((opt, oi) => {
            let className = 'option-btn';
            if (confirmed[currentQ] !== undefined) {
              if (oi === q.correctIndex) className += ' correct';
              else if (oi === confirmed[currentQ] && oi !== q.correctIndex) className += ' incorrect';
            } else if (selected[currentQ] === oi) {
              className += ' selected';
            }
            return (
              <button
                key={oi}
                className={className}
                onClick={() => selectOption(currentQ, oi)}
              >
                <span className="option-label">{'ABCD'[oi]}</span>
                {opt}
              </button>
            );
          })}
        </div>

        {confirmed[currentQ] !== undefined && q.explanation && (
          <div className={confirmed[currentQ] === q.correctIndex ? 'feedback-correct' : 'feedback-incorrect'}
               style={{ marginTop: '1rem' }}>
            {confirmed[currentQ] === q.correctIndex ? '✓ Correct! ' : '✗ Incorrect. '}
            <FormattedText text={q.explanation} />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem' }}>
          <button
            className="btn btn-secondary"
            onClick={() => setCurrentQ(Math.max(0, currentQ - 1))}
            disabled={currentQ === 0}
          >
            Previous
          </button>

          {confirmed[currentQ] === undefined ? (
            <button
              className="btn btn-primary"
              onClick={() => confirmAnswer(currentQ)}
              disabled={selected[currentQ] === undefined}
            >
              Submit Answer
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={() => {
                if (currentQ < questions.length - 1) {
                  setCurrentQ(currentQ + 1);
                } else {
                  finishQuiz();
                }
              }}
            >
              {currentQ < questions.length - 1 ? 'Next' : 'Finish'}
            </button>
          )}
        </div>
      </div>

      {/* Question navigator */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
        {questions.map((_, i) => {
          let bg = 'var(--bg)';
          let border = 'var(--border)';
          if (confirmed[i] !== undefined) {
            if (confirmed[i] === questions[i].correctIndex) {
              bg = '#dcfce7'; border = 'var(--success)';
            } else {
              bg = '#fee2e2'; border = 'var(--danger)';
            }
          }
          if (i === currentQ) border = 'var(--primary)';
          return (
            <button
              key={i}
              onClick={() => setCurrentQ(i)}
              style={{
                width: 36, height: 36, borderRadius: 'var(--radius)',
                border: `2px solid ${border}`, background: bg,
                cursor: 'pointer', fontWeight: i === currentQ ? 700 : 400,
                fontSize: '0.85rem', fontFamily: 'inherit',
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
