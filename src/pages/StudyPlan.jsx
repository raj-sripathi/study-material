import { Link } from 'react-router-dom';

export default function StudyPlan({ studyPlan }) {
  if (!studyPlan) {
    return (
      <div className="page">
        <h1 className="page-title">Study Plan</h1>
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <h2 style={{ marginBottom: '0.75rem' }}>No notes uploaded yet</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            Upload your math notes (PDF or images) and Claude will create a personalized study plan.
          </p>
          <Link to="/" className="btn btn-primary" style={{ textDecoration: 'none' }}>
            Upload Notes
          </Link>
        </div>
      </div>
    );
  }

  const { title, subject, topics, resources } = studyPlan;

  return (
    <div className="page">
      <h1 className="page-title">{title || 'Study Plan'}</h1>
      <p className="page-subtitle">{subject || ''}</p>

      <div className="study-plan">
        {topics.map((topic) => (
          <div key={topic.id} className="topic-card">
            <h3>
              <span className="topic-number">{topic.id}</span>
              {topic.title}
            </h3>

            {topic.formulas?.map((f, i) => (
              <div key={i} className="formula">{f}</div>
            ))}

            <ul className="examples">
              {topic.keyPoints?.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>

            {topic.examples?.length > 0 && (
              <div style={{ marginTop: '0.75rem' }}>
                <strong style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Worked example:</strong>
                {topic.examples.map((ex, i) => (
                  <div key={i} className="formula" style={{ fontSize: '0.95rem' }}>{ex}</div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {resources && resources.length > 0 && (
        <div className="resources-section">
          <h2 style={{ marginBottom: '1rem' }}>External Resources</h2>
          {resources.map((r, i) => (
            <a key={i} href={r.url} target="_blank" rel="noopener noreferrer" className="resource-link">
              {r.title} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
