import React, { useState, useEffect } from 'react';
import { Search, Brain, Zap, Briefcase, AlertTriangle, BookOpen, Target, TrendingUp, Info, Sparkles, CheckCircle2 } from 'lucide-react';
import { Skill, LearningAnalysis, CareerRecommendation, UserProfile } from '../types';
import { analyzeUserSkills, getGeneralSkillRecommendations, analyzeWeaknessesFromText, getCareerRecommendations } from '../services/geminiService';

interface SkillDiscoveryProps {
  skills: Skill[];
  setSkills: (skills: Skill[]) => void;
  userProfile: UserProfile;
}

export const SkillDiscovery: React.FC<SkillDiscoveryProps> = ({ skills, setSkills, userProfile }) => {
  const [activeTab, setActiveTab] = useState<'my-skills' | 'discover' | 'career'>('my-skills');
  const [journal, setJournal] = useState('');
  const [experience, setExperience] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Market Recommendations State
  const [marketRecs, setMarketRecs] = useState<Skill[]>([]);
  const [loadingMarket, setLoadingMarket] = useState(false);
  
  // Career Recommendations State
  const [careerRecs, setCareerRecs] = useState<CareerRecommendation[]>([]);
  const [loadingCareer, setLoadingCareer] = useState(false);
  
  // Analysis State
  const [analysis, setAnalysis] = useState<LearningAnalysis | null>(null);

  useEffect(() => {
    if (activeTab === 'discover' && marketRecs.length === 0) {
      fetchMarketRecs();
    }
  }, [activeTab]);

  const fetchMarketRecs = async () => {
    setLoadingMarket(true);
    try {
      const recs = await getGeneralSkillRecommendations();
      setMarketRecs(recs);
    } catch (e) { 
      console.error(e); 
    }
    setLoadingMarket(false);
  };

  const handleAnalysis = async () => {
    if (!journal && !experience) return;
    setLoading(true);
    try {
      const combinedText = `${journal} ${experience}`;
      
      const [foundSkills, weaknessAnalysis] = await Promise.all([
        analyzeUserSkills(journal, experience),
        analyzeWeaknessesFromText(combinedText)
      ]);

      const newSkillSet = [...skills];
      foundSkills.forEach(fs => {
        if (!newSkillSet.find(s => s.name.toLowerCase() === fs.name.toLowerCase())) {
          newSkillSet.push(fs);
        }
      });
      
      setSkills(newSkillSet);
      setAnalysis(weaknessAnalysis);
      setJournal('');
      setExperience('');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleGetCareerAdvice = async () => {
    if (skills.length === 0) return;
    setLoadingCareer(true);
    try {
      const recs = await getCareerRecommendations(skills, userProfile);
      setCareerRecs(recs);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingCareer(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Navigation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-border-subtle">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">Skills &amp; Career</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Write about what you do to uncover your strengths, explore popular skills, and find matching career paths.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex p-1 bg-surface border border-border-subtle rounded-[10px] self-start sm:self-auto max-w-full overflow-x-auto whitespace-nowrap">
          <button
            onClick={() => setActiveTab('my-skills')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-[8px] transition-colors ${
              activeTab === 'my-skills' 
                ? 'bg-primary text-white font-semibold shadow-sm' 
                : 'text-slate-400 hover:text-ink'
            }`}
          >
            My Skills
          </button>
          <button
            onClick={() => setActiveTab('discover')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-[8px] transition-colors ${
              activeTab === 'discover' 
                ? 'bg-primary text-white font-semibold shadow-sm' 
                : 'text-slate-400 hover:text-ink'
            }`}
          >
            In-Demand Skills
          </button>
          <button
            onClick={() => setActiveTab('career')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-[8px] transition-colors ${
              activeTab === 'career' 
                ? 'bg-primary text-white font-semibold shadow-sm' 
                : 'text-slate-400 hover:text-ink'
            }`}
          >
            Career Ideas
          </button>
        </div>
      </div>

      {/* Tab 1: My Skill Profile */}
      {activeTab === 'my-skills' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Detector Form (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-surface p-5 sm:p-6 rounded-2xl border border-border-subtle">
              <div className="flex items-center gap-2.5 mb-2 text-ink">
                <div className="w-8 h-8 rounded-[10px] bg-surface-elevated border border-border-subtle text-slate-400 flex items-center justify-center flex-shrink-0">
                  <Brain size={17} />
                </div>
                <div>
                  <h3 className="text-base font-semibold">Find Your Strengths</h3>
                  <span className="text-[11px] text-slate-500">From your everyday notes</span>
                </div>
              </div>
              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                Tell us what you worked on or enjoy doing. We&apos;ll list your skills and suggest helpful next steps to grow.
              </p>
              
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    What you did recently
                  </label>
                  <textarea
                    className="w-full bg-dark border border-border rounded-[10px] p-3 text-xs text-ink placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors leading-relaxed"
                    rows={3}
                    placeholder="Recent tasks or wins..."
                    value={journal}
                    onChange={(e) => setJournal(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Past work or projects
                  </label>
                  <textarea
                    className="w-full bg-dark border border-border rounded-[10px] p-3 text-xs text-ink placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors leading-relaxed"
                    rows={3}
                    placeholder="Past jobs or projects..."
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                  />
                </div>

                <button
                  onClick={handleAnalysis}
                  disabled={loading || (!journal && !experience)}
                  className="w-full bg-primary hover:bg-primary-hover disabled:opacity-50 text-white py-2.5 rounded-[10px] text-xs font-semibold transition-colors flex justify-center items-center gap-2 shadow-sm min-h-[42px]"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Finding your skills...</span>
                    </>
                  ) : (
                    <>
                      <Search size={14} />
                      <span>Find My Skills</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-2 border-t border-border-subtle">
                  <Info size={12} className="flex-shrink-0" />
                  <span>Write in plain English — no formal resume needed.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Identified Skills & Growth Areas (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            {/* Identified Skills Card */}
            <div className="bg-surface p-5 sm:p-6 rounded-2xl border border-border-subtle">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-ink">Your Saved Skills</h3>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    ({skills.length} {skills.length === 1 ? 'skill' : 'skills'})
                  </span>
                </div>
                <span className="text-xs text-slate-500">Auto-saved</span>
              </div>

              {skills.length === 0 ? (
                <div className="text-center py-10 px-4 border border-dashed border-border rounded-2xl text-slate-500">
                  <Brain size={28} className="mx-auto text-slate-500 mb-2" />
                  <p className="text-sm font-medium text-ink">No skills saved yet</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Add a short note on the left and click &ldquo;Find My Skills&rdquo; to get started.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {skills.map((skill, idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl bg-surface-card border border-border-subtle hover:border-border transition-colors">
                      <div className="flex justify-between items-start gap-3 mb-1.5">
                        <h4 className="text-sm font-semibold text-ink">{skill.name}</h4>
                        <div className="flex items-center gap-2 text-xs font-mono text-slate-400 flex-shrink-0">
                          <span className="capitalize">{skill.category}</span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-ink font-medium tabular-nums">{skill.proficiency}%</span>
                        </div>
                      </div>
                      <div className="w-full bg-dark rounded-full h-1.5 mb-2 overflow-hidden">
                        <div className="bg-primary h-full rounded-full transition-all duration-500" style={{ width: `${skill.proficiency}%` }} />
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{skill.reasoning}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Growth Areas & Recommendations */}
            {analysis && (
              <div className="bg-surface p-5 sm:p-6 rounded-2xl border border-border-subtle space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-ink flex items-center gap-2 mb-1">
                    <AlertTriangle className="text-slate-400" size={17} />
                    <span>Areas to Improve</span>
                  </h3>
                  <p className="text-xs text-slate-400">Small improvements here can make a big difference in your growth.</p>
                </div>
                
                <div className="p-4 rounded-2xl bg-surface-card border border-border-subtle space-y-2">
                  {analysis.weaknesses.map((w, i) => (
                    <div key={i} className="text-xs text-slate-300 flex items-start gap-2.5 leading-relaxed">
                      <span className="text-slate-500 mt-0.5 flex-shrink-0">•</span>
                      <span>{w}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <h4 className="text-sm font-semibold text-ink flex items-center gap-2 mb-3">
                    <BookOpen className="text-slate-400" size={16} />
                    <span>Helpful Next Steps</span>
                  </h4>
                  <div className="grid gap-2.5">
                    {analysis.courses.map((course, idx) => (
                      <div key={idx} className="p-3.5 rounded-2xl bg-surface-card border border-border-subtle hover:border-border transition-colors">
                        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                          <span className="font-semibold text-ink capitalize">{course.type}</span>
                          <span className="text-slate-500">{course.platform}</span>
                        </div>
                        <h5 className="font-semibold text-ink text-sm mb-1">{course.title}</h5>
                        <p className="text-xs text-slate-400 mb-2 leading-relaxed">{course.description}</p>
                        <div className="text-[11px] text-slate-500">
                          Focus: <span className="text-slate-300">{course.focusArea}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Market Recommendations (Top Skills for 2026) */}
      {activeTab === 'discover' && (
        <div className="space-y-5">
          {/* Header Banner */}
          <div className="p-5 sm:p-6 rounded-2xl bg-surface border border-border-subtle flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-1">
                <Sparkles size={14} />
                <span>Trending Now</span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-ink tracking-tight">In-Demand Skills for 2026</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
                Useful, fast-growing skills employers are looking for across technology, problem-solving, and communication.
              </p>
            </div>
            <button 
              onClick={fetchMarketRecs}
              disabled={loadingMarket}
              className="px-4 py-2 bg-surface-elevated hover:bg-slate-700 text-ink border border-border rounded-[10px] text-xs font-medium transition-colors self-start md:self-auto flex-shrink-0"
            >
              {loadingMarket ? "Refreshing..." : "Refresh List"}
            </button>
          </div>

          {loadingMarket ? (
            <div className="text-center text-slate-400 py-16">
              <span className="inline-block w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mb-2" />
              <p className="text-xs">Loading popular skills for 2026...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {marketRecs.map((rec, idx) => (
                <div key={idx} className="p-5 rounded-2xl bg-surface border border-border-subtle hover:border-border transition-colors flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-8 h-8 rounded-[10px] bg-surface-elevated border border-border-subtle flex items-center justify-center text-slate-400">
                        {rec.category === 'technical' ? <Briefcase size={16} /> : <Zap size={16} />}
                      </div>
                      <span className="text-[11px] capitalize text-slate-500">
                        {rec.category}
                      </span>
                    </div>
                    <h4 className="font-semibold text-ink text-base mb-2 tracking-tight">{rec.name}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed mb-4">
                      {rec.reasoning}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-border-subtle/70 flex items-center justify-between text-[11px] text-slate-500">
                    <span>2026 Outlook</span>
                    <span className="text-emerald font-medium">High Demand</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-2">
            <Info size={12} className="flex-shrink-0" />
            <span>Suggestions are updated from current hiring trends and everyday workplace needs.</span>
          </div>
        </div>
      )}

      {/* Tab 3: Career Pathfinder */}
      {activeTab === 'career' && (
        <div className="space-y-5">
          {/* Header Banner */}
          <div className="p-5 sm:p-6 rounded-2xl bg-surface border border-border-subtle flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-1">
                <Target size={14} />
                <span>Personalized Suggestions</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-ink tracking-tight">Career Ideas</h2>
              <p className="text-xs text-slate-400 mt-1">
                Matched to your <strong className="text-ink">{skills.length} saved {skills.length === 1 ? 'skill' : 'skills'}</strong> and long-term goals.
              </p>
            </div>
            {skills.length >= 3 && (
              <button
                onClick={handleGetCareerAdvice}
                disabled={loadingCareer}
                className="bg-primary hover:bg-primary-hover text-white px-5 py-2.5 rounded-[10px] text-xs font-semibold transition-colors shadow-sm self-start md:self-auto flex-shrink-0 flex items-center gap-2"
              >
                {loadingCareer ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Finding matches...</span>
                  </>
                ) : (
                  <>
                    <TrendingUp size={14} />
                    <span>Show Career Ideas</span>
                  </>
                )}
              </button>
            )}
          </div>
          
          {(!userProfile.role || !userProfile.longTermGoals) && (
            <div className="p-4 rounded-2xl bg-surface border border-border-subtle flex items-start gap-3">
              <div className="p-2 bg-surface-elevated rounded-[10px] text-slate-400 flex-shrink-0 mt-0.5">
                <Info size={15} />
              </div>
              <div>
                <h4 className="text-ink font-medium text-xs">Get closer matches</h4>
                <p className="text-slate-400 text-xs mt-0.5 leading-relaxed">
                  Add your current role and long-term goals in <strong>Settings &amp; Profile</strong> so suggestions fit what you want next.
                </p>
              </div>
            </div>
          )}

          {skills.length < 3 ? (
            <div className="text-center py-14 bg-surface/40 rounded-2xl border border-dashed border-border px-4">
              <Target size={32} className="text-slate-500 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-ink mb-1">Add 3 skills to unlock</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mb-4">
                Save at least 3 skills in the &ldquo;My Skills&rdquo; tab so we can suggest career paths that fit your strengths.
              </p>
              <button
                onClick={() => setActiveTab('my-skills')}
                className="text-xs font-semibold text-white bg-primary hover:bg-primary-hover px-4 py-2 rounded-[10px] transition-colors"
              >
                Go to My Skills
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {careerRecs.length === 0 && !loadingCareer && (
                <div className="col-span-full text-center py-14 border border-dashed border-border rounded-2xl bg-surface/40 text-slate-500 px-4">
                  <Briefcase size={28} className="mx-auto text-slate-500 mb-2" />
                  <p className="text-sm font-medium text-ink">Ready when you are</p>
                  <p className="text-xs text-slate-400 mt-1">Click &ldquo;Show Career Ideas&rdquo; above to see roles that match your skills.</p>
                </div>
              )}
              
              {careerRecs.map((rec, idx) => (
                <div key={idx} className="bg-surface rounded-2xl border border-border-subtle overflow-hidden flex flex-col justify-between">
                  <div className="p-5 sm:p-6 border-b border-border-subtle bg-surface-card/60">
                    <div className="flex flex-wrap sm:flex-nowrap justify-between items-start gap-2 sm:gap-4 mb-2">
                      <h3 className="text-lg font-bold text-ink tracking-tight">{rec.role}</h3>
                      <span className="font-mono text-xs font-semibold text-emerald tabular-nums flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                        <CheckCircle2 size={13} />
                        <span>{rec.matchScore}% match</span>
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{rec.description}</p>
                  </div>
                  
                  <div className="p-5 sm:p-6 space-y-5 flex-grow">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-400 mb-2.5 flex items-center gap-1.5">
                        <TrendingUp size={14} className="text-slate-400" />
                        <span>Key Skills</span>
                      </h4>
                      <div className="flex flex-wrap gap-1.5 text-xs text-ink">
                        {rec.requiredSkills.map((s, i) => (
                          <span key={i} className="px-2.5 py-1 rounded-full bg-surface-card border border-border-subtle text-[11px] font-medium">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-slate-400 mb-2.5 flex items-center gap-1.5">
                        <BookOpen size={14} className="text-slate-400" />
                        <span>Steps to Get There</span>
                      </h4>
                      <div className="space-y-2.5">
                        {rec.growthPlan.map((step, i) => (
                          <div key={i} className="flex items-start gap-2.5 text-xs text-slate-300">
                            <span className="w-5 h-5 rounded-full bg-surface-elevated border border-border flex items-center justify-center font-mono text-[10px] text-slate-400 flex-shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <span className="leading-relaxed">{step}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-2">
            <Info size={12} className="flex-shrink-0" />
            <span>Use these ideas as a starting point and tailor them to your own interests.</span>
          </div>
        </div>
      )}
    </div>
  );
};
