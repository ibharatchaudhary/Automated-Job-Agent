import React, { useState, useEffect } from 'react';
import { HelpCircle, RefreshCw, Star, Sparkles, Send, Award, AwardIcon, AlertCircle, ArrowRight, CheckSquare } from 'lucide-react';

export default function InterviewPrep({ parsedSkills, selectedJob, jobsList = [] }) {
  const [activeJob, setActiveJob] = useState(null);
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  
  // Feedback states
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [feedbacks, setFeedbacks] = useState([]); // Array of feedbacks for each question
  const [activeFeedback, setActiveFeedback] = useState(null);

  // Sync selected job if passed from job search tab
  useEffect(() => {
    if (selectedJob) {
      setActiveJob(selectedJob);
      setQuestions([]);
      setFeedbacks([]);
      setCurrentIdx(0);
      setUserAnswer('');
    }
  }, [selectedJob]);

  const handleSelectJobChange = (e) => {
    const val = e.target.value;
    if (val === 'custom') {
      setActiveJob({ id: 'custom', title: '', description: '', company_name: 'Custom Role' });
    } else {
      const job = jobsList.find(j => j.id === val);
      if (job) setActiveJob(job);
    }
    setQuestions([]);
    setFeedbacks([]);
    setCurrentIdx(0);
    setUserAnswer('');
  };

  const startInterview = async () => {
    if (!activeJob) return;
    setLoading(true);
    setQuestions([]);
    setFeedbacks([]);
    setCurrentIdx(0);
    setUserAnswer('');
    setActiveFeedback(null);

    try {
      const response = await fetch('/api/interview/questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          job_title: activeJob.title,
          job_description: activeJob.description,
          skills: parsedSkills || []
        })
      });

      if (!response.ok) throw new Error("Failed to load interview questions.");
      const data = await response.json();
      setQuestions(data.questions || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async () => {
    if (!userAnswer.trim()) return;
    setSubmittingAnswer(true);
    setActiveFeedback(null);

    const questionText = questions[currentIdx].question;

    try {
      const response = await fetch('/api/interview/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: questionText,
          user_answer: userAnswer
        })
      });

      if (!response.ok) throw new Error("Failed to evaluate answer.");
      const data = await response.json();

      const newFeedback = {
        questionId: questions[currentIdx].id,
        answer: userAnswer,
        score: data.score,
        verdict: data.verdict,
        feedback: data.feedback,
        missing_details: data.missing_details
      };

      setFeedbacks([...feedbacks, newFeedback]);
      setActiveFeedback(newFeedback);
    } catch (error) {
      console.error(error);
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleNext = () => {
    setCurrentIdx(currentIdx + 1);
    setUserAnswer('');
    setActiveFeedback(null);
  };

  const getVerdictStyle = (verdict) => {
    switch (verdict?.toLowerCase()) {
      case 'excellent': return 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10';
      case 'good': return 'text-cyan-400 border-cyan-500/20 bg-cyan-500/10';
      case 'average': return 'text-amber-400 border-amber-500/20 bg-amber-500/10';
      default: return 'text-rose-400 border-rose-500/20 bg-rose-500/10';
    }
  };

  const getAverageScore = () => {
    if (feedbacks.length === 0) return 0;
    const total = feedbacks.reduce((acc, f) => acc + f.score, 0);
    return Math.round(total / feedbacks.length);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Title */}
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-violet-400 to-brand-400 bg-clip-text text-transparent flex items-center justify-center space-x-2">
          <Sparkles className="text-violet-400" size={28} />
          <span>AI Interview Simulator</span>
        </h2>
        <p className="text-slate-400 text-sm">
          Practice role-specific mock questions generated from your target job, submit your answers, and receive instant feedback grading and tips.
        </p>
      </div>

      <div className="max-w-3xl mx-auto">
        {/* Step 1: Choose Job & Start */}
        {questions.length === 0 && !loading && (
          <div className="glass rounded-2xl p-8 text-center space-y-6">
            <div className="p-4 bg-violet-500/10 border border-violet-500/20 rounded-full w-16 h-16 flex items-center justify-center text-violet-400 mx-auto">
              <HelpCircle size={32} />
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <h3 className="text-lg font-bold text-slate-100">Configure Your Mock Interview</h3>
              <p className="text-xs text-slate-400">Choose which job role you want to practice. The AI will customize the technical and behavioral questions accordingly.</p>
            </div>

            <div className="max-w-sm mx-auto space-y-4">
              <select
                value={activeJob ? activeJob.id : ''}
                onChange={handleSelectJobChange}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all"
              >
                <option value="" disabled>-- Choose a target role --</option>
                {jobsList.map(j => (
                  <option key={j.id} value={j.id}>{j.title} ({j.company_name})</option>
                ))}
                <option value="custom">++ Create Custom Role ++</option>
              </select>

              {activeJob && activeJob.id === 'custom' && (
                <div className="space-y-3 pt-2 animate-fadeIn">
                  <input 
                    type="text" 
                    placeholder="Enter Custom Job Title (e.g. Data Scientist)" 
                    value={activeJob.title}
                    onChange={(e) => setActiveJob({...activeJob, title: e.target.value})}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all"
                  />
                  <textarea 
                    placeholder="Enter Job Description (Optional - helps AI generate precise questions)"
                    value={activeJob.description}
                    onChange={(e) => setActiveJob({...activeJob, description: e.target.value})}
                    rows={3}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all"
                  />
                </div>
              )}

              <button
                onClick={startInterview}
                disabled={!activeJob || (activeJob.id === 'custom' && !activeJob.title.trim())}
                className="w-full bg-gradient-to-r from-violet-600 to-brand-600 hover:from-violet-500 hover:to-brand-500 text-white rounded-xl py-3 text-sm font-semibold transition-all shadow-lg shadow-violet-600/10 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Start Practice Session
              </button>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="glass rounded-2xl p-20 text-center space-y-4 flex flex-col items-center justify-center">
            <RefreshCw className="animate-spin text-violet-400" size={36} />
            <p className="text-slate-300 font-semibold text-sm">Formulating Interview Questions...</p>
            <p className="text-xs text-slate-500 max-w-xs leading-relaxed">Analyzing your skills and job duties to craft realistic scenario questions using Gemini.</p>
          </div>
        )}

        {/* Step 2: The Interview Questionnaire */}
        {questions.length > 0 && currentIdx < questions.length && (
          <div className="space-y-6">
            {/* Question card */}
            <div className="glass rounded-2xl p-6 space-y-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-violet-600/5 rounded-full blur-2xl" />
              <div className="flex justify-between items-center text-xs">
                <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-400 font-semibold uppercase tracking-wide">
                  Question {currentIdx + 1} of {questions.length}
                </span>
                <span className="text-violet-400 font-medium">
                  Type: {questions[currentIdx].type}
                </span>
              </div>

              <h3 className="text-base sm:text-lg font-bold text-slate-100 leading-snug">
                {questions[currentIdx].question}
              </h3>
            </div>

            {/* Answer Input and Grading Report */}
            {!activeFeedback ? (
              <div className="space-y-4">
                <textarea
                  rows={6}
                  placeholder="Type your detailed answer here. Focus on naming specific methodologies, coding libraries, or using the STAR framework..."
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all font-sans leading-relaxed"
                />

                <div className="flex justify-between items-center">
                  <button 
                    onClick={() => { setQuestions([]); setFeedbacks([]); }}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-300"
                  >
                    Reset Session
                  </button>

                  <button
                    onClick={submitAnswer}
                    disabled={submittingAnswer || !userAnswer.trim()}
                    className="bg-brand-600 hover:bg-brand-500 text-white px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center space-x-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submittingAnswer ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        <span>Grading Answer...</span>
                      </>
                    ) : (
                      <>
                        <Send size={14} />
                        <span>Submit Answer</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-fadeIn">
                {/* AI Review Card */}
                <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1">
                      <Sparkles size={12} className="text-brand-400" />
                      <span>AI Coach Grading</span>
                    </span>
                    <span className={`px-2.5 py-1 border rounded-lg text-xs font-bold ${getVerdictStyle(activeFeedback.verdict)}`}>
                      {activeFeedback.verdict} ({activeFeedback.score}/100)
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">{activeFeedback.feedback}</p>

                  {activeFeedback.missing_details && activeFeedback.missing_details.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <span className="text-xs font-bold text-slate-400 block uppercase">Things you could have mentioned:</span>
                      <div className="space-y-1.5">
                        {activeFeedback.missing_details.map((detail, idx) => (
                          <div key={idx} className="flex items-start space-x-2 text-xs text-rose-400/90 pl-1">
                            <ArrowRight size={12} className="shrink-0 mt-0.5 text-rose-400" />
                            <span>{detail}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleNext}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-100 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all border border-slate-700 flex items-center space-x-1.5"
                  >
                    <span>{currentIdx + 1 === questions.length ? 'Show Session Summary' : 'Next Question'}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 3: End of Session Summary */}
        {questions.length > 0 && currentIdx === questions.length && (
          <div className="glass rounded-2xl p-8 text-center space-y-6 animate-fadeIn max-w-xl mx-auto">
            <div className="p-4 bg-brand-500/10 border border-brand-500/25 rounded-full w-20 h-20 flex items-center justify-center text-brand-400 mx-auto relative">
              <Award size={40} />
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-bold text-slate-100">Practice Completed!</h3>
              <p className="text-xs text-slate-400">Here is your overall score summary for the {activeJob?.title} prep session.</p>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl max-w-xs mx-auto border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 text-sm font-medium">Session Score:</span>
              <strong className="text-2xl text-brand-400">{getAverageScore()}%</strong>
            </div>

            <div className="space-y-3 text-left max-w-md mx-auto pt-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Question breakdown:</span>
              <div className="space-y-2">
                {feedbacks.map((f, i) => (
                  <div key={i} className="flex justify-between items-center text-xs p-2.5 rounded bg-slate-900/50 border border-slate-850">
                    <span className="text-slate-300 truncate max-w-[240px]">Q{i+1}: {questions[i]?.question}</span>
                    <span className="font-semibold text-brand-300">{f.score}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-center space-x-4 pt-4">
              <button 
                onClick={startInterview}
                className="bg-brand-600 hover:bg-brand-500 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-md shadow-brand-600/10"
              >
                Retake Interview
              </button>
              <button 
                onClick={() => { setQuestions([]); setFeedbacks([]); }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-100 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all border border-slate-700"
              >
                Change Role
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
