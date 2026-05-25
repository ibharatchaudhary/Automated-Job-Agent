import React, { useState, useEffect } from 'react';
import { Search, MapPin, Briefcase, DollarSign, ExternalLink, Sparkles, Check, AlertCircle, RefreshCw, Send, Calendar } from 'lucide-react';

export default function JobCards({ parsedSkills, candidateName, candidateEmail, sessionToken, onSelectJobForAts, onSelectJobForPrep, onOpenAuth }) {
  const [jobs, setJobs] = useState([]);
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('Any');
  const [loading, setLoading] = useState(false);
  const [activeJob, setActiveJob] = useState(null);
  
  // Personalized Filters State
  const [minMatchScore, setMinMatchScore] = useState(10);
  const [onlyMatchingSkills, setOnlyMatchingSkills] = useState(false);

  // Status State
  const [jobStatuses, setJobStatuses] = useState({});
  const [visitedJobs, setVisitedJobs] = useState(new Set());
  const [statusLoadingId, setStatusLoadingId] = useState(null);

  // Fetch job statuses from SQLite database
  useEffect(() => {
    const fetchStatuses = async () => {
      if (!sessionToken) {
        setJobStatuses({});
        return;
      }
      try {
        const response = await fetch('/api/jobs/statuses', {
          headers: {
            'Authorization': `Bearer ${sessionToken}`
          }
        });
        if (response.ok) {
          const data = await response.json();
          setJobStatuses(data);
        }
      } catch (error) {
        console.error("Failed to fetch job statuses:", error);
      }
    };
    fetchStatuses();
  }, [sessionToken]);

  // AI Justification State
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState(null);

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/jobs/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q,
          location,
          experience_level: experienceLevel,
          skills: parsedSkills || [],
          min_match_score: minMatchScore > 10 ? minMatchScore : null,
          only_matching_skills: onlyMatchingSkills
        })
      });
      if (response.ok) {
        const data = await response.json();
        setJobs(data);
      }
    } catch (error) {
      console.error("Failed to fetch jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  // Debounced search trigger: automatically re-fetches when any search query/filter changes
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchJobs();
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [q, location, experienceLevel, minMatchScore, onlyMatchingSkills, parsedSkills]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchJobs();
  };

  const handleJobClick = (job) => {
    setActiveJob(job);
    setAiReport(null); // Reset previous report
  };

  const handleVisit = (job) => {
    window.open(job.share_link, '_blank');
    setVisitedJobs(prev => new Set(prev).add(job.id));
  };

  const handleSetStatus = async (job, status) => {
    if (!sessionToken) {
      onOpenAuth();
      return;
    }
    setStatusLoadingId(job.id);

    try {
      const response = await fetch('/api/jobs/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionToken}`
        },
        body: JSON.stringify({
          job_id: job.id,
          status: status,
          job_data: job
        })
      });

      if (response.ok) {
        setJobStatuses(prev => ({ ...prev, [job.id]: status }));
      }
    } catch (error) {
      console.error("Error setting job status:", error);
    } finally {
      setStatusLoadingId(null);
    }
  };

  const generateAiInsight = async (job) => {
    setAiLoading(true);
    setAiReport(null);
    try {
      const response = await fetch('/api/ats-optimize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          skills: parsedSkills || [],
          job_title: job.title,
          job_description: job.description
        })
      });
      if (response.ok) {
        const data = await response.json();
        setAiReport(data);
      }
    } catch (error) {
      console.error("Failed to fetch AI report:", error);
    } finally {
      setAiLoading(false);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
    if (score >= 50) return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
    return 'text-rose-400 border-rose-500/30 bg-rose-500/10';
  };

  const getProgressColor = (score) => {
    if (score >= 80) return 'bg-emerald-500';
    if (score >= 50) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Search Bar Form */}
      <form onSubmit={handleSearchSubmit} className="glass rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400 uppercase">Search Role</label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 text-slate-500" size={16} />
              <input 
                type="text" 
                placeholder="e.g. React, Developer..." 
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400 uppercase">Location</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 text-slate-500" size={16} />
              <input 
                type="text" 
                placeholder="e.g. Remote, Mumbai..." 
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400 uppercase">Experience</label>
            <select 
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-500 transition-all"
            >
              <option value="Any">Any Experience</option>
              <option value="Internship">Internship</option>
              <option value="Junior">Junior (1-2 years)</option>
              <option value="Mid">Mid Level (3-5 years)</option>
              <option value="Senior">Senior (5+ years)</option>
            </select>
          </div>

          <button 
            type="submit" 
            className="w-full bg-brand-600 hover:bg-brand-500 text-white rounded-xl py-2 text-sm font-semibold transition-all shadow-lg shadow-brand-600/10 flex items-center justify-center space-x-2"
          >
            <span>Find Matches</span>
          </button>
        </div>

        {/* Personalized Resume & AI Filters */}
        <div className="pt-3 border-t border-slate-800/60 flex flex-col md:flex-row gap-4 items-center justify-between">
          {(!parsedSkills || parsedSkills.length === 0) ? (
            <div className="flex items-center space-x-2 text-amber-400/80 bg-amber-500/5 border border-amber-500/10 px-3 py-2 rounded-xl text-xs w-full justify-center">
              <AlertCircle size={14} className="shrink-0" />
              <span>Upload and parse a resume in the Resume Analyzer tab first to enable personalized skills-matching filters.</span>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
                <label className="flex items-center space-x-2.5 text-xs text-slate-300 cursor-pointer select-none">
                  <input 
                    type="checkbox"
                    checked={onlyMatchingSkills}
                    onChange={(e) => setOnlyMatchingSkills(e.target.checked)}
                    className="w-4 h-4 rounded bg-slate-950 border-slate-800 text-brand-600 focus:ring-brand-500 focus:ring-offset-slate-900 focus:ring-2 focus:ring-offset-2 transition-all cursor-pointer"
                  />
                  <span>Match my Resume Skills</span>
                </label>
              </div>

              <div className="flex items-center space-x-3 w-full md:w-80">
                <span className="text-xs text-slate-400 shrink-0 select-none">Min Match Score:</span>
                <input 
                  type="range"
                  min="10"
                  max="100"
                  value={minMatchScore}
                  onChange={(e) => setMinMatchScore(parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-brand-500 focus:outline-none"
                />
                <span className="text-xs font-bold text-brand-400 shrink-0 w-8 text-right select-none">{minMatchScore}%</span>
              </div>
            </>
          )}
        </div>
      </form>

      {/* Grid List of Job Cards */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <RefreshCw className="animate-spin text-brand-400" size={32} />
          <p className="text-sm text-slate-500">Searching and ranking jobs...</p>
        </div>
      ) : jobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {jobs.map((job) => (
            <div 
              key={job.id} 
              onClick={() => handleJobClick(job)}
              className="glass glass-hover rounded-2xl p-6 flex flex-col justify-between cursor-pointer group animate-scaleUp"
            >
              <div className="space-y-4">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <h3 className="text-lg font-bold text-slate-100 group-hover:text-brand-400 transition-all truncate max-w-[180px] sm:max-w-xs">
                        {job.title}
                      </h3>
                      {jobStatuses[job.id] === 'applied' && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-semibold flex items-center space-x-0.5 shrink-0">
                          <Check size={10} />
                          <span>Applied</span>
                        </span>
                      )}
                      {jobStatuses[job.id] === 'rejected' && (
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-semibold flex items-center space-x-0.5 shrink-0">
                          <AlertCircle size={10} />
                          <span>Rejected</span>
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-400">{job.company_name}</p>
                  </div>
                  {parsedSkills && parsedSkills.length > 0 && (
                    <span className={`px-2.5 py-1 border rounded-lg text-xs font-semibold shrink-0 ${getScoreColor(job.match_score)}`}>
                      {job.match_score}% Match
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-y-2 text-xs text-slate-400">
                  <div className="flex items-center space-x-1 mr-4">
                    <MapPin size={14} className="text-slate-500" />
                    <span>{job.location}</span>
                  </div>
                  <div className="flex items-center space-x-1 mr-4">
                    <Briefcase size={14} className="text-slate-500" />
                    <span>{job.experience_level}</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <DollarSign size={14} className="text-slate-500" />
                    <span>{job.salary_range}</span>
                  </div>
                  
                  {/* Dynamic Posted Time Badge */}
                  {job.posted_at && (
                    <div className="flex items-center space-x-1 ml-auto text-brand-400 font-semibold bg-brand-500/5 px-2.5 py-0.5 rounded-lg border border-brand-500/10 text-[10px]">
                      <span>{job.posted_at}</span>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-400 line-clamp-3">
                  {job.description}
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-800 flex justify-between items-center text-xs">
                <div className="flex flex-wrap gap-1 max-w-[50%]">
                  {job.skills.slice(0, 2).map((skill, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-400 truncate max-w-[70px]">
                      {skill}
                    </span>
                  ))}
                  {job.skills.length > 2 && <span className="text-slate-500 text-[10px] shrink-0">+{job.skills.length - 2}</span>}
                </div>
                
                <div className="flex items-center space-x-2 shrink-0">
                  {jobStatuses[job.id] ? (
                    <span className={`px-2.5 py-1 rounded-lg font-semibold text-[10px] flex items-center space-x-1 border ${
                      jobStatuses[job.id] === 'applied' 
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                        : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                    }`}>
                      {jobStatuses[job.id] === 'applied' ? <Check size={10} /> : <AlertCircle size={10} />}
                      <span>{jobStatuses[job.id] === 'applied' ? 'Applied' : 'Rejected'}</span>
                    </span>
                  ) : visitedJobs.has(job.id) ? (
                    <div className="flex space-x-1">
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleSetStatus(job, 'applied'); }}
                        disabled={statusLoadingId === job.id}
                        className="px-2 py-1 bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/20 hover:border-emerald-500 text-emerald-300 hover:text-white rounded-lg text-[10px] font-semibold flex items-center space-x-1 transition-all"
                      >
                        {statusLoadingId === job.id ? <RefreshCw size={10} className="animate-spin" /> : <Check size={10} />}
                        <span>Applied?</span>
                      </button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleSetStatus(job, 'rejected'); }}
                        disabled={statusLoadingId === job.id}
                        className="px-2 py-1 bg-rose-600/20 hover:bg-rose-600 border border-rose-500/20 hover:border-rose-500 text-rose-300 hover:text-white rounded-lg text-[10px] font-semibold flex items-center space-x-1 transition-all"
                      >
                        {statusLoadingId === job.id ? <RefreshCw size={10} className="animate-spin" /> : <AlertCircle size={10} />}
                        <span>Not Type</span>
                      </button>
                    </div>
                  ) : (
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleVisit(job); }}
                      className="px-2.5 py-1 bg-brand-600/20 hover:bg-brand-600 border border-brand-500/20 hover:border-brand-500 text-brand-300 hover:text-white rounded-lg font-semibold text-[10px] flex items-center space-x-1 transition-all shadow-sm"
                    >
                      <ExternalLink size={10} />
                      <span>Visit Job Page</span>
                    </button>
                  )}
                  
                  <span className="text-slate-400 hover:text-brand-400 font-semibold transition-all shrink-0">
                    Details &rarr;
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 glass rounded-2xl">
          <AlertCircle className="mx-auto text-slate-600 mb-3" size={32} />
          <p className="text-slate-400 font-medium">No matching jobs found.</p>
          <p className="text-xs text-slate-500 mt-1">Try adjusting your filters or parsing a resume first to set match skills.</p>
        </div>
      )}

      {/* Slide-over Detailed Drawer for Active Job */}
      {activeJob && (
        <div className="fixed inset-0 z-50 overflow-hidden" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
          <div className="absolute inset-0 overflow-hidden">
            {/* Overlay */}
            <div 
              onClick={() => setActiveJob(null)} 
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity" 
            />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-screen max-w-xl">
                <div className="flex h-full flex-col overflow-y-scroll bg-slate-900/95 border-l border-slate-800 text-slate-200 shadow-2xl p-6 space-y-6">
                  {/* Drawer Header */}
                  <div className="flex justify-between items-start pb-4 border-b border-slate-800">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-slate-100">{activeJob.title}</h2>
                        {jobStatuses[activeJob.id] === 'applied' && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center space-x-1">
                            <Check size={12} />
                            <span>Applied</span>
                          </span>
                        )}
                        {jobStatuses[activeJob.id] === 'rejected' && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold flex items-center space-x-1">
                            <AlertCircle size={12} />
                            <span>Rejected</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-2 text-xs text-slate-400">
                        <span>{activeJob.company_name}</span>
                        {activeJob.posted_at && (
                          <>
                            <span className="text-slate-600">•</span>
                            <span className="text-brand-400 font-semibold flex items-center space-x-0.5">
                              <Calendar size={12} />
                              <span>{activeJob.posted_at}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <button 
                      onClick={() => setActiveJob(null)}
                      className="rounded-lg p-1.5 hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-all text-sm font-semibold"
                    >
                      Close
                    </button>
                  </div>

                  {/* Status update banner can go here if needed */}

                  {/* Quick Match stats */}
                  {parsedSkills && parsedSkills.length > 0 && (
                    <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-semibold uppercase text-slate-400">Local Resume Fit</span>
                        <span className="text-sm font-bold text-brand-400">{activeJob.match_score}% Skills Match</span>
                      </div>
                      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-500 ${getProgressColor(activeJob.match_score)}`}
                          style={{ width: `${activeJob.match_score}%` }}
                        />
                      </div>

                      {/* Matching and missing skills */}
                      <div className="grid grid-cols-2 gap-4 pt-2 text-xs">
                        <div className="space-y-1">
                          <span className="text-slate-500 font-semibold flex items-center space-x-1">
                            <Check size={12} className="text-emerald-400" />
                            <span>Matching ({activeJob.matching_skills?.length || 0})</span>
                          </span>
                          <p className="text-slate-300 font-medium">{activeJob.matching_skills?.join(', ') || 'None'}</p>
                        </div>
                        <div className="space-y-1">
                          <span className="text-slate-500 font-semibold flex items-center space-x-1">
                            <AlertCircle size={12} className="text-rose-400" />
                            <span>Missing ({activeJob.missing_skills?.length || 0})</span>
                          </span>
                          <p className="text-slate-300 font-medium">{activeJob.missing_skills?.join(', ') || 'None'}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Metadata list */}
                  <div className="grid grid-cols-3 gap-2 text-xs text-slate-400 bg-slate-950/30 p-3 rounded-lg border border-slate-800/40">
                    <div className="text-center p-2">
                      <span className="text-slate-500 block">Location</span>
                      <strong className="text-slate-300 mt-0.5 block truncate">{activeJob.location}</strong>
                    </div>
                    <div className="text-center p-2 border-x border-slate-800">
                      <span className="text-slate-500 block">Experience</span>
                      <strong className="text-slate-300 mt-0.5 block">{activeJob.experience_level}</strong>
                    </div>
                    <div className="text-center p-2">
                      <span className="text-slate-500 block">Salary Range</span>
                      <strong className="text-slate-300 mt-0.5 block truncate">{activeJob.salary_range}</strong>
                    </div>
                  </div>

                  {/* Actions buttons */}
                  <div className="flex gap-3">
                    {jobStatuses[activeJob.id] ? (
                      <div className={`flex-1 py-2.5 rounded-xl text-center text-sm font-semibold flex items-center justify-center space-x-2 border ${
                        jobStatuses[activeJob.id] === 'applied'
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                      }`}>
                        {jobStatuses[activeJob.id] === 'applied' ? <Check size={14} /> : <AlertCircle size={14} />}
                        <span>{jobStatuses[activeJob.id] === 'applied' ? 'Applied' : 'Rejected'}</span>
                      </div>
                    ) : visitedJobs.has(activeJob.id) ? (
                      <>
                        <button 
                          onClick={() => handleSetStatus(activeJob, 'applied')}
                          disabled={statusLoadingId === activeJob.id}
                          className="flex-1 bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/30 hover:border-emerald-500 text-emerald-400 hover:text-white py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center space-x-2 transition-all"
                        >
                          {statusLoadingId === activeJob.id ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
                          <span>Applied?</span>
                        </button>
                        <button 
                          onClick={() => handleSetStatus(activeJob, 'rejected')}
                          disabled={statusLoadingId === activeJob.id}
                          className="flex-1 bg-rose-600/20 hover:bg-rose-600 border border-rose-500/30 hover:border-rose-500 text-rose-400 hover:text-white py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center space-x-2 transition-all"
                        >
                          {statusLoadingId === activeJob.id ? <RefreshCw size={14} className="animate-spin" /> : <AlertCircle size={14} />}
                          <span>Not Type!</span>
                        </button>
                      </>
                    ) : (
                      <button 
                        onClick={() => handleVisit(activeJob)}
                        className="flex-1 py-2.5 rounded-xl text-center text-sm font-semibold flex items-center justify-center space-x-2 transition-all border bg-brand-600 hover:bg-brand-500 border-brand-600 hover:border-brand-500 text-white shadow-lg shadow-brand-600/15"
                      >
                        <span>Visit Job Page</span>
                        <ExternalLink size={14} />
                      </button>
                    )}

                    <button 
                      onClick={() => onSelectJobForAts(activeJob)}
                      className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-xl text-sm font-semibold transition-all shadow-md shadow-indigo-600/10"
                    >
                      Optimize Resume (ATS)
                    </button>

                    <button 
                      onClick={() => onSelectJobForPrep(activeJob)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-100 p-2.5 rounded-xl text-sm font-semibold transition-all border border-slate-700"
                      title="Practice Mock Interview"
                    >
                      Interview Prep
                    </button>
                  </div>

                  {/* AI match analysis button (Zero cost optimization on-demand) */}
                  <div className="pt-2">
                    {!aiReport && !aiLoading && (
                      <button 
                        onClick={() => generateAiInsight(activeJob)}
                        className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-brand-600/15 to-indigo-600/15 border border-brand-500/25 hover:border-brand-500/40 text-brand-300 text-xs font-semibold py-3 rounded-xl transition-all"
                      >
                        <Sparkles size={14} className="text-brand-400" />
                        <span>Generate AI Match Insights (Gemini)</span>
                      </button>
                    )}

                    {aiLoading && (
                      <div className="flex items-center justify-center py-6 space-x-2 text-xs text-brand-400 bg-slate-950/20 border border-slate-800/40 rounded-xl">
                        <RefreshCw size={14} className="animate-spin" />
                        <span>Analyzing Job Description with Gemini AI...</span>
                      </div>
                    )}

                    {aiReport && (
                      <div className="p-5 rounded-xl bg-gradient-to-br from-indigo-950/40 to-slate-950 border border-indigo-500/20 space-y-4 animate-fadeIn">
                        <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
                          <Sparkles size={14} />
                          <span>Gemini AI Match analysis</span>
                        </div>

                        <div className="space-y-3 text-xs">
                          <div className="flex justify-between items-center text-slate-300">
                            <span>Adjusted AI Match Score</span>
                            <span className="font-bold text-slate-100 text-sm">{aiReport.match_score}%</span>
                          </div>
                          
                          {aiReport.missing_keywords && aiReport.missing_keywords.length > 0 && (
                            <div className="space-y-1">
                              <span className="text-rose-400 font-semibold block">Missing Core Keywords:</span>
                              <p className="text-slate-400">{aiReport.missing_keywords.join(', ')}</p>
                            </div>
                          )}

                          {aiReport.action_plans && aiReport.action_plans.length > 0 && (
                            <div className="space-y-1">
                              <span className="text-emerald-400 font-semibold block">Resume Action Plan:</span>
                              <ul className="list-disc pl-4 space-y-1 text-slate-400">
                                {aiReport.action_plans.map((action, idx) => (
                                  <li key={idx}>{action}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Job Description text */}
                  <div className="space-y-3 pt-4 border-t border-slate-800">
                    <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Role Description</h4>
                    <p className="text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">{activeJob.description}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
