import React, { useState, useEffect } from 'react';
import { Sparkles, FileText, CheckCircle2, XCircle, ArrowRight, RefreshCw, AlertCircle } from 'lucide-react';

export default function AtsOptimizer({ parsedSkills, selectedJob, jobsList = [] }) {
  const [activeJob, setActiveJob] = useState(null);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  // Sync selected job if passed from job search tab
  useEffect(() => {
    if (selectedJob) {
      setActiveJob(selectedJob);
      setIsCustomMode(false);
      setReport(null);
    }
  }, [selectedJob]);

  const handleSelectJobChange = (e) => {
    const job = jobsList.find(j => j.id === e.target.value);
    if (job) {
      setActiveJob(job);
      setReport(null);
    }
  };

  const handleOptimize = async () => {
    const title = isCustomMode ? customTitle : (activeJob ? activeJob.title : '');
    const description = isCustomMode ? customDesc : (activeJob ? activeJob.description : '');

    if (!title || !description) {
      setError("Please specify a job title and description first.");
      return;
    }

    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const response = await fetch('/api/ats-optimize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          skills: parsedSkills || [],
          job_title: title,
          job_description: description
        })
      });

      if (!response.ok) {
        throw new Error("Failed to generate ATS report.");
      }

      const data = await response.json();
      setReport(data);
    } catch (err) {
      setError(err.message || "An unexpected error occurred during optimization.");
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    if (score >= 50) return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Title */}
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-brand-400 bg-clip-text text-transparent flex items-center justify-center space-x-2">
          <Sparkles className="text-brand-400 animate-pulse" size={28} />
          <span>ATS Keyword Optimizer</span>
        </h2>
        <p className="text-slate-400 text-sm">
          Select an existing job or paste a custom description to align your resume with ATS filters and bypass automated rejection.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 max-w-5xl mx-auto items-start">
        {/* Input Panel (Col span 2) */}
        <div className="lg:col-span-2 glass rounded-2xl p-6 space-y-6">
          {/* Tabs for selecting or pasting job */}
          <div className="flex bg-slate-950 p-1.5 rounded-xl border border-slate-800">
            <button
              onClick={() => { setIsCustomMode(false); setReport(null); }}
              className={`flex-1 text-xs font-semibold py-2 rounded-lg transition-all ${
                !isCustomMode ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Select Job Post
            </button>
            <button
              onClick={() => { setIsCustomMode(true); setReport(null); }}
              className={`flex-1 text-xs font-semibold py-2 rounded-lg transition-all ${
                isCustomMode ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Paste Custom Job
            </button>
          </div>

          {/* Form */}
          {!isCustomMode ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 uppercase">Target Job Position</label>
                <select
                  value={activeJob ? activeJob.id : ''}
                  onChange={handleSelectJobChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all"
                >
                  <option value="" disabled>-- Choose an active job --</option>
                  {jobsList.map(j => (
                    <option key={j.id} value={j.id}>{j.title} ({j.company_name})</option>
                  ))}
                </select>
              </div>

              {activeJob && (
                <div className="p-4 rounded-xl bg-slate-950/40 border border-slate-800/80 space-y-2 text-xs">
                  <p className="font-semibold text-slate-300">{activeJob.title}</p>
                  <p className="text-slate-500">{activeJob.company_name} | {activeJob.location}</p>
                  <div className="pt-2">
                    <p className="text-slate-400 font-medium block uppercase text-[10px] tracking-wide mb-1">Expectations</p>
                    <p className="text-slate-500 line-clamp-4 leading-relaxed">{activeJob.description}</p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 uppercase">Job Title</label>
                <input
                  type="text"
                  placeholder="e.g. Lead React Developer"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400 uppercase">Job Description / Requirements</label>
                <textarea
                  placeholder="Paste the full job description text here..."
                  rows={8}
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-brand-500 transition-all font-sans leading-relaxed"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleOptimize}
            disabled={loading || (!isCustomMode && !activeJob)}
            className="w-full bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white rounded-xl py-3 text-sm font-semibold transition-all shadow-lg shadow-brand-600/10 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                <span>Running ATS Audit...</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>Analyze & Optimize Resume</span>
              </>
            )}
          </button>
        </div>

        {/* Results Panel (Col span 3) */}
        <div className="lg:col-span-3 space-y-6">
          {report ? (
            <div className="glass rounded-2xl p-6 space-y-6 animate-fadeIn">
              {/* Score summary */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-slate-800">
                <div className="space-y-1.5 text-center sm:text-left">
                  <span className="px-2.5 py-0.5 border rounded-lg text-xs font-semibold uppercase tracking-wider bg-brand-500/5 border-brand-500/20 text-brand-300">
                    ATS Audit Results
                  </span>
                  <h3 className="text-xl font-bold text-slate-100">Resume Optimization Score</h3>
                  <p className="text-xs text-slate-400">Calculated based on keywords overlap, semantic relevance and requirements fit.</p>
                </div>
                <div className={`p-4 border rounded-full text-center shrink-0 w-24 h-24 flex flex-col justify-center items-center shadow-lg ${getScoreColor(report.match_score)}`}>
                  <span className="text-2xl font-extrabold">{report.match_score}%</span>
                  <span className="text-[9px] uppercase font-bold tracking-wide">Match</span>
                </div>
              </div>

              {/* Skills Lists */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
                    <CheckCircle2 className="text-emerald-400" size={14} />
                    <span>Matching Keywords ({report.matching_skills?.length || 0})</span>
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {report.matching_skills && report.matching_skills.length > 0 ? (
                      report.matching_skills.map((skill, idx) => (
                        <span key={idx} className="px-2.5 py-1 text-xs rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">None detected.</span>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
                    <XCircle className="text-rose-400" size={14} />
                    <span>Missing Core Keywords ({report.missing_keywords?.length || 0})</span>
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {report.missing_keywords && report.missing_keywords.length > 0 ? (
                      report.missing_keywords.map((skill, idx) => (
                        <span key={idx} className="px-2.5 py-1 text-xs rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400">
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">Perfect keyword alignment!</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Recommendations */}
              <div className="pt-4 border-t border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Actionable Tailoring Suggestions
                </h4>
                <div className="space-y-3">
                  {report.action_plans && report.action_plans.length > 0 ? (
                    report.action_plans.map((action, idx) => (
                      <div key={idx} className="flex items-start space-x-2.5 text-xs text-slate-300 bg-slate-950/30 p-3 rounded-xl border border-slate-800/40">
                        <ArrowRight className="text-brand-400 shrink-0 mt-0.5" size={14} />
                        <span>{action}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500">No suggestions needed. Your resume is well optimized for this role!</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-2xl py-24 text-center">
              <FileText className="text-slate-600 mb-3" size={36} />
              <p className="text-slate-400 font-medium">Ready for Optimization</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                {parsedSkills && parsedSkills.length > 0 
                  ? "Configure your target job on the left and run the analyzer to inspect keywords."
                  : "Please upload and parse a resume first to define your candidate profile."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
