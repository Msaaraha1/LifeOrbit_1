
import React, { useState } from 'react';
import { BookOpen, AlertTriangle, TrendingUp, ExternalLink } from 'lucide-react';
import { Task, Skill, LearningAnalysis } from '../types';
import { generateLearningPlan } from '../services/geminiService';

interface LearningHubProps {
  tasks: Task[];
  skills: Skill[];
  reflection: string;
}

export const LearningHub: React.FC<LearningHubProps> = ({ tasks, skills, reflection }) => {
  const [analysis, setAnalysis] = useState<LearningAnalysis | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const result = await generateLearningPlan(tasks, skills, reflection);
      setAnalysis(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!analysis && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
        <div className="bg-surface p-6 rounded-full border border-slate-700 mb-4">
           <TrendingUp size={48} className="text-primary" />
        </div>
        <h2 className="text-2xl font-bold text-ink">Analyze Your Growth</h2>
        <p className="text-slate-400 max-w-lg">
          Based on your incomplete tasks and daily reflections, our AI can identify your weaknesses 
          and recommend personalized courses to help you improve.
        </p>
        
        {tasks.length === 0 ? (
          <p className="text-amber-400 text-sm bg-amber-900/20 px-4 py-2 rounded-lg border border-amber-900/50">
            Please add some tasks and log your daily progress in the Planner first.
          </p>
        ) : (
          <button 
            onClick={handleAnalyze}
            className="bg-primary hover:bg-primary-hover text-white px-8 py-3 rounded-xl font-medium transition-colors shadow-lg shadow-primary/25"
          >
            Analyze My Weaknesses
          </button>
        )}
      </div>
    );
  }

  if (loading) {
     return (
       <div className="flex flex-col items-center justify-center py-32 text-center">
         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
         <p className="text-slate-400">Analyzing your performance patterns...</p>
       </div>
     );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-ink">Learning Plan</h2>
          <p className="text-slate-400">Targeted improvements based on your routine.</p>
        </div>
        <button 
          onClick={handleAnalyze}
          className="text-sm text-primary hover:text-ink underline"
        >
          Refresh Analysis
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Weaknesses Section */}
        <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4 text-red-400">
            <AlertTriangle size={20} />
            <h3 className="font-semibold text-lg">Areas for Improvement</h3>
          </div>
          <ul className="space-y-3">
            {analysis?.weaknesses.map((weakness, idx) => (
              <li key={idx} className="flex gap-3 text-slate-300 bg-dark/50 p-3 rounded-lg border border-red-500/10">
                <span className="text-red-400 font-bold">•</span>
                {weakness}
              </li>
            ))}
          </ul>
        </div>

        {/* Info Card */}
        <div className="bg-surface border border-slate-700 rounded-xl p-6 flex flex-col justify-center">
           <h3 className="text-ink font-semibold mb-2">Why this matters?</h3>
           <p className="text-slate-400 text-sm leading-relaxed">
             Identifying gaps in your daily execution is the fastest way to grow. 
             These recommendations are specifically chosen to address the "difficulties" you logged in your daily planner.
           </p>
        </div>
      </div>

      {/* Courses Section */}
      <div>
        <h3 className="text-xl font-bold text-ink mb-4 flex items-center gap-2">
          <BookOpen size={24} className="text-secondary" />
          Recommended Resources
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {analysis?.courses.map((course, idx) => (
            <div key={idx} className="bg-surface rounded-xl border border-slate-700 overflow-hidden hover:border-slate-500 transition-colors flex flex-col">
              <div className="p-5 flex-grow">
                <div className="flex justify-between items-start mb-3">
                   <span className={`text-xs px-2 py-1 rounded text-white font-medium ${
                     course.type === 'Course' ? 'bg-indigo-600' : 
                     course.type === 'Article' ? 'bg-emerald-600' : 'bg-orange-600'
                   }`}>
                     {course.type}
                   </span>
                   <span className="text-xs text-slate-500 uppercase tracking-wider">{course.platform}</span>
                </div>
                <h4 className="font-bold text-ink text-lg mb-2">{course.title}</h4>
                <p className="text-slate-400 text-sm mb-4 line-clamp-3">
                  {course.description}
                </p>
                <div className="mt-auto">
                   <p className="text-xs text-slate-500 mb-1">Focus Area:</p>
                   <p className="text-sm text-secondary font-medium">{course.focusArea}</p>
                </div>
              </div>
              <div className="bg-slate-800/50 p-3 border-t border-slate-700 flex justify-center">
                <button className="text-sm text-ink flex items-center gap-2 hover:text-primary transition-colors">
                  View Resource <ExternalLink size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
