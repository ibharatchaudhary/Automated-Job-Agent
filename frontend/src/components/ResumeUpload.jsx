import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';

export default function ResumeUpload({ parsedData, setParsedData, sessionToken }) {
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      uploadFile(e.target.files[0]);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current.click();
  };

  const uploadFile = async (file) => {
    const validTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    if (!validTypes.includes(file.type) && !file.name.endsWith('.pdf') && !file.name.endsWith('.docx')) {
      setError("Unsupported file format. Please upload a PDF or DOCX file.");
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    const headers = {};
    if (sessionToken) {
      headers['Authorization'] = `Bearer ${sessionToken}`;
    }

    try {
      const response = await fetch('/api/parse', {
        method: 'POST',
        headers: headers,
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || "Failed to parse resume.");
      }

      const resData = await response.json();
      if (resData.success && resData.data) {
        setParsedData(resData.data);
      } else {
        throw new Error("No data returned from parser.");
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "An unexpected error occurred during parsing.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-brand-400 to-indigo-400 bg-clip-text text-transparent">
          Resume Parser & Analyzer
        </h2>
        <p className="text-slate-400 text-sm md:text-base">
          Upload your resume in PDF or DOCX format. Our local AI will extract skills, education, and career experience to kickstart your matching.
        </p>
      </div>

      <div className="max-w-xl mx-auto">
        <form 
          onDragEnter={handleDrag} 
          onSubmit={(e) => e.preventDefault()}
          className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
            dragActive ? 'border-brand-500 bg-brand-500/5 scale-[1.01]' : 'border-slate-800 bg-slate-900/40'
          } ${loading ? 'pointer-events-none opacity-80' : ''}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.docx"
            onChange={handleChange}
          />

          <div className="flex flex-col items-center justify-center space-y-4">
            {loading ? (
              <div className="p-4 bg-brand-500/10 rounded-full text-brand-400 animate-spin">
                <RefreshCw size={36} />
              </div>
            ) : parsedData ? (
              <div className="p-4 bg-emerald-500/10 rounded-full text-emerald-400">
                <CheckCircle2 size={36} />
              </div>
            ) : (
              <div className="p-4 bg-slate-800 rounded-full text-slate-400">
                <Upload size={36} />
              </div>
            )}

            <div className="space-y-1">
              <p className="text-base font-semibold">
                {loading ? 'Analyzing Resume...' : parsedData ? 'Resume Uploaded Successfully!' : 'Drag & drop your file here'}
              </p>
              <p className="text-xs text-slate-500">
                Supports PDF, DOCX up to 10MB
              </p>
            </div>

            {!loading && (
              <button
                type="button"
                onClick={onButtonClick}
                className="px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-500 rounded-xl transition-all shadow-lg shadow-brand-600/20"
              >
                {parsedData ? 'Upload Another' : 'Browse Files'}
              </button>
            )}
          </div>

          {dragActive && (
            <div 
              className="absolute inset-0 w-full h-full rounded-2xl"
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
            />
          )}
        </form>

        {error && (
          <div className="mt-4 p-4 rounded-xl bg-rose-500/15 border border-rose-500/20 flex items-center space-x-3 text-rose-400 text-sm">
            <AlertCircle className="shrink-0" size={18} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {parsedData && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto pt-4">
          {/* Main info card */}
          <div className="md:col-span-1 glass rounded-2xl p-6 space-y-6">
            <div className="space-y-2">
              <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-brand-500/15 text-brand-400 tracking-wider uppercase">
                Candidate Info
              </span>
              <h3 className="text-xl font-bold text-slate-100">{parsedData.name || 'John Doe'}</h3>
              <p className="text-xs text-slate-400 italic">{parsedData.summary || 'No summary available.'}</p>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-800 text-sm text-slate-300">
              {parsedData.email && (
                <div className="flex items-center space-x-2">
                  <span className="text-slate-500 font-semibold w-12">Email:</span>
                  <span className="truncate">{parsedData.email}</span>
                </div>
              )}
              {parsedData.phone && (
                <div className="flex items-center space-x-2">
                  <span className="text-slate-500 font-semibold w-12">Phone:</span>
                  <span>{parsedData.phone}</span>
                </div>
              )}
              {parsedData.links && parsedData.links.length > 0 && (
                <div className="space-y-1">
                  <span className="text-slate-500 font-semibold block">Links:</span>
                  <div className="flex flex-col space-y-1 text-xs">
                    {parsedData.links.map((link, idx) => (
                      <a 
                        key={idx} 
                        href={link.startsWith('http') ? link : `https://${link}`} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="text-brand-400 hover:underline truncate"
                      >
                        {link}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Detailed experiences and skills */}
          <div className="md:col-span-2 space-y-6">
            {/* Skills Card */}
            <div className="glass rounded-2xl p-6">
              <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Extracted Skills</h4>
              <div className="flex flex-wrap gap-2">
                {parsedData.skills && parsedData.skills.length > 0 ? (
                  parsedData.skills.map((skill, idx) => (
                    <span 
                      key={idx}
                      className="px-3 py-1.5 rounded-xl text-xs bg-slate-800/80 border border-slate-700 text-slate-200 shadow-sm hover:border-brand-500/40 hover:text-brand-300 transition-all cursor-default"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">No skills parsed.</span>
                )}
              </div>
            </div>

            {/* Experience / Education Card */}
            <div className="glass rounded-2xl p-6 space-y-6">
              <div>
                <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Work Experience</h4>
                {parsedData.experience && parsedData.experience.length > 0 ? (
                  <div className="space-y-4">
                    {parsedData.experience.map((exp, idx) => (
                      <div key={idx} className="border-l-2 border-brand-500/20 pl-4 py-1 relative">
                        <div className="absolute w-3 h-3 bg-brand-500 rounded-full -left-[7px] top-[7px] border border-slate-950" />
                        <h5 className="font-semibold text-slate-200">{exp.title}</h5>
                        <p className="text-xs text-slate-400">{exp.company} | {exp.duration}</p>
                        <p className="text-xs text-slate-500 mt-1">{exp.responsibilities}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No experience information parsed. Add experience to your resume for better jobs matching.</p>
                )}
              </div>

              {parsedData.education && parsedData.education.length > 0 && (
                <div className="pt-4 border-t border-slate-800">
                  <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Education</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {parsedData.education.map((edu, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-950/40 border border-slate-800">
                        <h5 className="font-semibold text-xs text-slate-200">{edu.degree}</h5>
                        <p className="text-[10px] text-slate-400">{edu.institution}</p>
                        <span className="text-[10px] text-brand-400 mt-1 block font-medium">{edu.year}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
