import React, { useState, useEffect } from 'react';
import { FileText, Briefcase, Sparkles, HelpCircle, User, Code2, LogOut, CheckSquare, XCircle } from 'lucide-react';

// Import components
import ResumeUpload from './components/ResumeUpload';
import JobCards from './components/JobCards';
import AtsOptimizer from './components/AtsOptimizer';
import InterviewPrep from './components/InterviewPrep';
import AuthModal from './components/AuthModal';
import SavedJobs from './components/SavedJobs';

export default function App() {
  const [activeTab, setActiveTab] = useState('resume');
  const [parsedData, setParsedData] = useState(null);
  const [selectedJobForAts, setSelectedJobForAts] = useState(null);
  const [selectedJobForPrep, setSelectedJobForPrep] = useState(null);
  const [jobsList, setJobsList] = useState([]);
  
  // Authentication State
  const [user, setUser] = useState(null);
  const [sessionToken, setSessionToken] = useState(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  // Fetch initial jobs database for selection lists in ATS and Prep tabs
  useEffect(() => {
    const fetchAllJobs = async () => {
      try {
        const response = await fetch('/api/jobs/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q: '', location: '', experience_level: 'Any', skills: [] })
        });
        if (response.ok) {
          const data = await response.json();
          setJobsList(data);
        }
      } catch (error) {
        console.error("Failed to load jobs list:", error);
      }
    };
    fetchAllJobs();
  }, []);

  // Check auth status on mount & exchange Google callback
  useEffect(() => {
    const checkAuth = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');
      
      if (code) {
        // Clear code from URL bar so it doesn't trigger on refresh
        window.history.replaceState({}, document.title, window.location.pathname);
        await handleGoogleLoginCallback(code);
      } else {
        const token = localStorage.getItem('session_token');
        if (token) {
          await fetchProfile(token);
        } else {
          setAuthLoading(false);
        }
      }
    };
    checkAuth();
  }, []);

  const fetchProfile = async (token) => {
    try {
      const response = await fetch('/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setUser(data.user);
          setSessionToken(token);
          if (data.resume) {
            setParsedData(data.resume);
          }
        } else {
          localStorage.removeItem('session_token');
        }
      } else {
        localStorage.removeItem('session_token');
      }
    } catch (err) {
      console.error("Failed to fetch user profile:", err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLoginCallback = async (code) => {
    setAuthLoading(true);
    try {
      const response = await fetch('/api/auth/google', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        localStorage.setItem('session_token', data.token);
        setUser(data.user);
        setSessionToken(data.token);
        await fetchProfile(data.token);
      } else {
        console.error("Failed to authenticate Google code:", data.detail);
      }
    } catch (err) {
      console.error("Google Auth callback error:", err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthSuccess = (userData, token) => {
    setUser(userData);
    setSessionToken(token);
    fetchProfile(token);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${sessionToken}`
        }
      });
    } catch (err) {
      console.error("Logout request failed:", err);
    }
    localStorage.removeItem('session_token');
    setUser(null);
    setSessionToken(null);
    setParsedData(null);
  };

  const handleSelectJobForAts = (job) => {
    setSelectedJobForAts(job);
    setActiveTab('ats');
  };

  const handleSelectJobForPrep = (job) => {
    setSelectedJobForPrep(job);
    setActiveTab('interview');
  };

  const tabs = [
    { id: 'resume', label: 'Resume Analyzer', icon: FileText },
    { id: 'jobs', label: 'Matching Jobs', icon: Briefcase },
    { id: 'ats', label: 'ATS Optimizer', icon: Sparkles },
    { id: 'interview', label: 'AI Interview Prep', icon: HelpCircle },
    { id: 'applied', label: 'Applied!', icon: CheckSquare },
    { id: 'rejected', label: 'Not my Type!', icon: XCircle },
  ];

  return (
    <div className="relative min-h-screen bg-[#0b0f19] text-slate-100 overflow-hidden">
      {/* Background radial glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full glow-bg-primary pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full glow-bg-secondary pointer-events-none" />

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 relative z-10 space-y-8">
        
        {/* Top Navbar */}
        <header className="glass rounded-2xl px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-brand-500/10 rounded-xl text-brand-400 border border-brand-500/15 shadow-sm">
              <Code2 size={24} />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white flex items-center space-x-2">
                <span>Automated Job Agent</span>
                <span className="text-[10px] uppercase font-bold tracking-wider bg-brand-500/10 border border-brand-500/20 text-brand-400 px-2 py-0.5 rounded">
                  v2.5
                </span>
              </h1>
              <p className="text-xs text-slate-400">Realtime JSearch, Google Auth & SQLite Profile Persistence</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            {authLoading ? (
              <div className="h-9 w-24 bg-slate-900 animate-pulse rounded-xl border border-slate-800" />
            ) : user ? (
              <div className="flex items-center space-x-3 bg-slate-950/40 p-1.5 pr-3 rounded-xl border border-slate-800/60 max-w-[260px] sm:max-w-md">
                <div className="p-1.5 bg-brand-500/10 rounded-lg text-brand-400">
                  <User size={16} />
                </div>
                <div className="text-xs truncate max-w-[100px] sm:max-w-[160px]">
                  <p className="font-semibold text-slate-200 truncate">{user.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">{user.email}</p>
                </div>
                <button 
                  onClick={handleLogout}
                  className="p-1 bg-slate-800/80 hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 rounded-lg transition-all border border-slate-700/60 hover:border-rose-500/20"
                  title="Sign Out"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button 
                onClick={() => setIsAuthModalOpen(true)}
                className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-semibold transition-all shadow-md shadow-brand-600/10"
              >
                Sign In / Sign Up
              </button>
            )}
          </div>
        </header>

        {/* Tab Selection */}
        <div className="flex bg-slate-950/60 p-1.5 rounded-2xl border border-slate-900 overflow-x-auto scrollbar-none">
          <div className="flex space-x-1 w-full min-w-max">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                    isActive 
                      ? 'bg-brand-600 text-white shadow-lg shadow-brand-600/20' 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Content Panel */}
        <main className="min-h-[500px]">
          {activeTab === 'resume' && (
            <ResumeUpload 
              parsedData={parsedData} 
              setParsedData={setParsedData} 
              sessionToken={sessionToken}
            />
          )}

          {activeTab === 'jobs' && (
            <JobCards 
              parsedSkills={parsedData?.skills || []}
              candidateName={user?.name || ''}
              candidateEmail={user?.email || ''}
              sessionToken={sessionToken}
              onSelectJobForAts={handleSelectJobForAts}
              onSelectJobForPrep={handleSelectJobForPrep}
              onOpenAuth={() => setIsAuthModalOpen(true)}
            />
          )}

          {activeTab === 'ats' && (
            <AtsOptimizer 
              parsedSkills={parsedData?.skills || []}
              selectedJob={selectedJobForAts}
              jobsList={jobsList}
            />
          )}

          {activeTab === 'interview' && (
            <InterviewPrep 
              parsedSkills={parsedData?.skills || []}
              selectedJob={selectedJobForPrep}
              jobsList={jobsList}
            />
          )}

          {activeTab === 'applied' && (
            <SavedJobs 
              status="applied" 
              sessionToken={sessionToken} 
              onOpenAuth={() => setIsAuthModalOpen(true)} 
            />
          )}

          {activeTab === 'rejected' && (
            <SavedJobs 
              status="rejected" 
              sessionToken={sessionToken} 
              onOpenAuth={() => setIsAuthModalOpen(true)} 
            />
          )}
        </main>

        {/* Footer */}
        <footer className="text-center pt-8 border-t border-slate-900 text-[10px] text-slate-600 space-y-1">
          <p>Automated Job Search Agent &copy; {new Date().getFullYear()} - Redesigned in React & FastAPI.</p>
          <p>Powered by Google Gemini 2.5 Flash for fully optimized AI assessments.</p>
        </footer>

      </div>

      {/* Authentication Modal Dialog */}
      <AuthModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  );
}
