import React, { useState, useEffect } from 'react';
import { ExternalLink, Check, AlertCircle, RefreshCw, MapPin, Briefcase, DollarSign } from 'lucide-react';

export default function SavedJobs({ status, sessionToken, onOpenAuth }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchJobs = async () => {
      if (!sessionToken) {
        setJobs([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const response = await fetch(`/api/jobs/saved?status=${status}`, {
          headers: {
            'Authorization': `Bearer ${sessionToken}`
          }
        });
        if (response.ok) {
          const data = await response.json();
          setJobs(data);
        }
      } catch (error) {
        console.error("Failed to fetch saved jobs:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchJobs();
  }, [status, sessionToken]);

  const handleRevertToApplied = async (job) => {
    try {
      const response = await fetch('/api/jobs/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionToken}`
        },
        body: JSON.stringify({
          job_id: job.id,
          status: 'applied',
          job_data: job
        })
      });
      if (response.ok) {
        setJobs(jobs.filter(j => j.id !== job.id));
        window.open(job.share_link, '_blank');
      }
    } catch (error) {
      console.error("Failed to update status", error);
    }
  };

  if (!sessionToken) {
    return (
      <div className="glass rounded-2xl p-20 text-center space-y-6 max-w-xl mx-auto animate-fadeIn">
        <div className={`p-4 border rounded-full w-20 h-20 flex items-center justify-center mx-auto ${
          status === 'applied' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
        }`}>
          {status === 'applied' ? <Check size={40} /> : <AlertCircle size={40} />}
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-100">Sign in to view your {status === 'applied' ? 'Applied Jobs' : 'Rejected Jobs'}</h2>
          <p className="text-slate-400 text-sm mt-2">Your personalized lists are securely synced to your account. Sign in or create an account to start tracking your job hunt.</p>
        </div>
        <button 
          onClick={onOpenAuth}
          className="bg-brand-600 hover:bg-brand-500 text-white px-6 py-3 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-brand-600/15"
        >
          Sign In / Sign Up
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center space-x-3 mb-6">
        <div className={`p-3 rounded-xl ${status === 'applied' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
          {status === 'applied' ? <Check size={24} /> : <AlertCircle size={24} />}
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-100">{status === 'applied' ? 'Applied Jobs' : 'Not My Type'}</h2>
          <p className="text-sm text-slate-400">{jobs.length} jobs {status === 'applied' ? 'tracked in your application pipeline' : 'hidden from your primary search'}.</p>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <RefreshCw className="animate-spin text-brand-400" size={32} />
          <p className="text-sm text-slate-500">Loading {status} jobs...</p>
        </div>
      ) : jobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {jobs.map((job) => (
            <div key={job.id} className="glass rounded-2xl p-6 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-slate-100 truncate">{job.title}</h3>
                  <p className="text-sm text-slate-400">{job.company_name}</p>
                </div>

                <div className="flex flex-wrap items-center gap-y-2 text-xs text-slate-400">
                  <div className="flex items-center space-x-1 mr-4">
                    <MapPin size={14} className="text-slate-500" />
                    <span className="truncate max-w-[100px]">{job.location}</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Briefcase size={14} className="text-slate-500" />
                    <span>{job.experience_level}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1">
                  {job.skills?.slice(0, 3).map((skill, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-400 truncate max-w-[70px]">
                      {skill}
                    </span>
                  ))}
                  {job.skills?.length > 3 && <span className="text-slate-500 text-[10px] shrink-0">+{job.skills.length - 3}</span>}
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-800 space-y-3">
                <button 
                  onClick={() => window.open(job.share_link, '_blank')}
                  className={`w-full py-2.5 rounded-xl text-center text-sm font-semibold flex items-center justify-center space-x-2 transition-all border ${
                    status === 'applied' 
                      ? 'bg-emerald-600/20 hover:bg-emerald-600 border-emerald-500/20 hover:border-emerald-500 text-emerald-300 hover:text-white' 
                      : 'bg-rose-600/20 hover:bg-rose-600 border-rose-500/20 hover:border-rose-500 text-rose-300 hover:text-white'
                  }`}
                >
                  <ExternalLink size={14} />
                  <span>View Original Post</span>
                </button>

                {status === 'rejected' && (
                  <div className="flex items-center justify-between bg-slate-900/50 rounded-lg p-2 border border-slate-800">
                    <span className="text-xs text-slate-400 pl-1 font-medium">Made a mistake?</span>
                    <button 
                      onClick={() => handleRevertToApplied(job)}
                      className="px-3 py-1.5 bg-brand-600/20 hover:bg-brand-600 text-brand-400 hover:text-white border border-brand-500/30 hover:border-brand-500 rounded-md text-[10px] font-bold uppercase tracking-wide transition-all flex items-center space-x-1"
                    >
                      <Check size={12} />
                      <span>Apply for the job</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 glass rounded-2xl">
          <AlertCircle className="mx-auto text-slate-600 mb-3" size={32} />
          <p className="text-slate-400 font-medium">No {status} jobs yet.</p>
          <p className="text-xs text-slate-500 mt-1">Go to Matching Jobs to start building your lists.</p>
        </div>
      )}
    </div>
  );
}
