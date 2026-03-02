import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import StudyPlan from './pages/StudyPlan'
import Practice from './pages/Practice'
import Quiz from './pages/Quiz'
import Upload from './pages/Upload'
import './App.css'

function App() {
  const [studyPlan, setStudyPlan] = useState(null)
  const [loading, setLoading] = useState(true)

  // Check if there's already a study plan on the server (survives page refresh)
  useEffect(() => {
    fetch('/api/study-plan')
      .then(res => res.json())
      .then(data => {
        if (data.studyPlan) setStudyPlan(data.studyPlan)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const hasNotes = !!studyPlan

  return (
    <BrowserRouter>
      <nav className="nav">
        <div className="nav-inner">
          <NavLink to="/" className="nav-brand">Math Study</NavLink>
          <div className="nav-links">
            <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>
              Upload Notes
            </NavLink>
            <NavLink to="/study" className={({ isActive }) => isActive ? 'active' : ''}>
              Study Plan
            </NavLink>
            <NavLink to="/practice" className={({ isActive }) => isActive ? 'active' : ''}>
              Practice
            </NavLink>
            <NavLink to="/quiz" className={({ isActive }) => isActive ? 'active' : ''}>
              Timed Quiz
            </NavLink>
          </div>
        </div>
      </nav>
      {loading ? (
        <div className="page">
          <div className="loading"><div className="spinner" /><p>Loading...</p></div>
        </div>
      ) : (
        <Routes>
          <Route path="/" element={<Upload onUpload={setStudyPlan} currentPlan={studyPlan} />} />
          <Route path="/study" element={<StudyPlan studyPlan={studyPlan} />} />
          <Route path="/practice" element={<Practice hasNotes={hasNotes} />} />
          <Route path="/quiz" element={<Quiz hasNotes={hasNotes} />} />
        </Routes>
      )}
    </BrowserRouter>
  )
}

export default App
