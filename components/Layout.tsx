import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Calendar, 
  Brain, 
  Target, 
  User, 
  Sparkles,
  ChevronRight,
  X,
  Briefcase,
  FileText,
  CheckCircle2,
  TrendingUp,
  Award,
  ExternalLink,
  Sun,
  Moon,
  LogIn,
  LogOut,
  Compass
} from 'lucide-react';
import { AppView, UserProfile, Task, Skill } from '../types';

interface LayoutProps {
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
  children: React.ReactNode;
  userProfile?: UserProfile;
  tasks?: Task[];
  skills?: Skill[];
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  authUserEmail?: string | null;
  onSignIn?: () => void;
  onSignOut?: () => void;
  authError?: string | null;
  onDismissAuthError?: () => void;
  onStartTour?: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ 
  currentView, 
  setCurrentView, 
  children, 
  userProfile,
  tasks = [],
  skills = [],
  theme,
  onToggleTheme,
  authUserEmail = null,
  onSignIn,
  onSignOut,
  authError = null,
  onDismissAuthError,
  onStartTour
}) => {
  const [showUserInfoModal, setShowUserInfoModal] = useState(false);

  const navItems = [
    { id: AppView.DASHBOARD, label: 'Overview', mobileLabel: 'Overview', icon: LayoutDashboard, description: 'Your daily summary & progress' },
    { id: AppView.PLANNER, label: 'Daily Routine', mobileLabel: 'Routine', icon: Calendar, description: 'Plan & check off your day' },
    { id: AppView.GOALS, label: 'Goals & Milestones', mobileLabel: 'Goals', icon: Target, description: 'Daily, weekly & monthly goals' },
    { id: AppView.SKILLS, label: 'Skill Intelligence', mobileLabel: 'Skills', icon: Brain, description: 'Skills, 2026 trends & careers' },
    { id: AppView.PROFILE, label: 'Settings & Profile', mobileLabel: 'Profile', icon: User, description: 'Profile, photo & account' },
  ];

  const currentNav = navItems.find(item => item.id === currentView) || navItems[0];

  const todayStr = new Date().toISOString().split('T')[0];
  const todaysTasks = tasks.filter(t => t.date === todayStr);
  const completedTasks = todaysTasks.filter(t => t.completed).length;

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const handleOpenUserProfile = () => {
    setShowUserInfoModal(true);
  };

  const handleGoToFullProfile = () => {
    setShowUserInfoModal(false);
    setCurrentView(AppView.PROFILE);
  };

  return (
    <div className="flex min-h-screen bg-dark text-ink font-sans selection:bg-primary/30 selection:text-ink max-w-full overflow-x-clip">
      {/* Desktop & Tablet Sidebar */}
      <aside className="sticky top-0 h-screen w-20 lg:w-64 flex-shrink-0 border-r border-border-subtle bg-surface/90 backdrop-blur-xl hidden md:flex flex-col z-30">
        {/* Brand Zone */}
        <div className="h-14 flex items-center justify-center lg:justify-start px-3 lg:px-5 border-b border-border-subtle">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-primary flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity="0.3" />
                <ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(-30 12 12)" />
              </svg>
            </div>
            <div className="hidden lg:block">
              <span className="font-bold text-base tracking-tight text-ink whitespace-nowrap">LifeOrbit</span>
              <p className="text-[11px] text-slate-500 leading-tight">Personal Growth</p>
            </div>
          </div>
        </div>

        {/* Navigation Zone */}
        <div className="px-2 lg:px-3 py-3 flex-grow flex flex-col justify-between min-h-0 overflow-y-auto">
          <nav className="space-y-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentView(item.id)}
                  className={`w-full flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-1 lg:gap-3 px-2 lg:px-3 py-2.5 rounded-[10px] text-sm font-medium transition-all duration-150 group relative min-h-[44px] ${
                    isActive
                      ? 'bg-primary/12 text-primary font-semibold'
                      : 'text-slate-400 hover:text-ink hover:bg-surface-elevated/70'
                  }`}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon
                    size={19}
                    className={`flex-shrink-0 transition-colors ${
                      isActive ? 'text-primary' : 'text-slate-400 group-hover:text-ink'
                    }`}
                  />
                  <span className="text-[10px] leading-tight lg:hidden whitespace-nowrap">
                    {item.mobileLabel}
                  </span>
                  <div className="hidden lg:flex flex-col text-left min-w-0">
                    <span className={`leading-tight truncate ${isActive ? 'text-ink' : ''}`}>
                      {item.label}
                    </span>
                    <span className="text-[11px] text-slate-500 font-normal leading-tight mt-0.5 truncate">
                      {item.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Compact overview note on wide desktop */}
          <div className="hidden lg:block p-3.5 rounded-2xl bg-surface-card border border-border-subtle mt-4">
            <p className="text-xs font-semibold text-ink mb-1">Your growth, organized</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Plan daily routines, track habits, and discover strengths in one place.
            </p>
          </div>
        </div>

        {/* Single Profile Trigger in Sidebar Footer */}
        <div className="p-2 lg:p-3 border-t border-border-subtle bg-dark/30">
          <button
            onClick={handleOpenUserProfile}
            className="flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-1 lg:gap-2.5 p-2 rounded-[10px] hover:bg-surface-elevated transition-colors w-full text-left group min-h-[44px]"
            title="View Profile & Account"
            aria-label="User Profile Info"
          >
            <div className="w-8 h-8 rounded-full bg-surface-elevated border border-border flex items-center justify-center text-ink font-semibold text-xs flex-shrink-0 overflow-hidden">
              {userProfile?.avatar ? (
                <img src={userProfile.avatar} alt={userProfile.name} className="w-full h-full object-cover" />
              ) : userProfile?.name ? (
                userProfile.name.charAt(0).toUpperCase()
              ) : (
                <User size={15} className="text-slate-400" />
              )}
            </div>
            <span className="text-[10px] text-slate-400 lg:hidden whitespace-nowrap">Profile</span>
            <div className="hidden lg:block overflow-hidden flex-grow min-w-0">
              <p className="text-xs font-semibold text-ink truncate">
                {userProfile?.name || 'Alex Mercer'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {userProfile?.role || 'Member'}
              </p>
            </div>
            <ChevronRight size={14} className="hidden lg:block text-slate-500 group-hover:text-ink flex-shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar (clean, no duplicate date or desktop avatar) */}
        <header className="sticky top-0 h-14 flex-shrink-0 border-b border-border-subtle bg-surface/90 backdrop-blur-md px-3.5 sm:px-6 lg:px-8 flex items-center justify-between z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Brand */}
            <div className="md:hidden flex items-center gap-2 flex-shrink-0">
              <div className="w-7 h-7 rounded-[10px] bg-primary flex items-center justify-center text-white">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity="0.3" />
                  <ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(-30 12 12)" />
                </svg>
              </div>
              <span className="font-bold text-sm text-ink tracking-tight">LifeOrbit</span>
            </div>

            {/* Breadcrumb Trail on Desktop */}
            <div className="hidden md:flex items-center gap-2 text-xs truncate">
              <span className="text-slate-500 font-medium">LifeOrbit</span>
              <span className="text-slate-600">/</span>
              <span className="text-ink font-semibold truncate">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Guided Tour Replay Button */}
            {onStartTour && (
              <button
                onClick={onStartTour}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[10px] bg-surface-elevated hover:bg-slate-700 text-slate-300 hover:text-ink border border-border-subtle transition-colors min-h-[34px] whitespace-nowrap"
                title="Take a quick guided tour"
                aria-label="Take a quick guided tour"
              >
                <Compass size={14} className="text-slate-400 flex-shrink-0" />
                <span className="text-xs font-medium hidden sm:inline">Tour</span>
              </button>
            )}

            {/* Light / Dark Theme Toggle Button */}
            <button
              onClick={onToggleTheme}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[10px] bg-surface-elevated hover:bg-slate-700 text-slate-300 hover:text-ink border border-border-subtle transition-colors min-h-[34px] whitespace-nowrap"
              title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            >
              {theme === 'dark' ? (
                <>
                  <Sun size={14} className="text-slate-400 flex-shrink-0" />
                  <span className="text-xs font-medium hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon size={14} className="text-slate-500 flex-shrink-0" />
                  <span className="text-xs font-medium hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            {/* Sign In Button when signed out */}
            {!authUserEmail && onSignIn && (
              <button
                onClick={onSignIn}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white transition-colors min-h-[34px] whitespace-nowrap text-xs font-semibold shadow-sm"
                title="Sign in with Google"
              >
                <LogIn size={14} className="flex-shrink-0" />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content Viewport (single page-level scroll) */}
        <main className="flex-1 pb-24 md:pb-8 max-w-full min-w-0">
          <div className="max-w-6xl mx-auto p-3.5 sm:p-5 lg:p-6 min-w-0">
            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-rose/10 border border-rose/25 text-rose text-xs flex items-center justify-between gap-3">
                <span>{authError}</span>
                {onDismissAuthError && (
                  <button
                    onClick={onDismissAuthError}
                    className="p-1 rounded hover:bg-rose/15 transition-colors flex-shrink-0"
                    aria-label="Dismiss alert"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface/95 backdrop-blur-lg border-t border-border-subtle z-40 px-1 py-1.5 flex justify-around items-center safe-area-bottom">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id)}
              className={`flex flex-col items-center justify-center min-w-[60px] py-1 px-1.5 rounded-[10px] transition-colors min-h-[48px] ${
                isActive ? 'text-primary font-semibold' : 'text-slate-400 hover:text-ink'
              }`}
            >
              <Icon size={20} className={isActive ? 'text-primary' : 'text-slate-400'} />
              <span className="text-[10px] mt-1 tracking-tight leading-none whitespace-nowrap">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Interactive User Information Modal / Popover */}
      {showUserInfoModal && (
        <div 
          className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setShowUserInfoModal(false)}
        >
          <div 
            className="bg-surface border border-border rounded-2xl w-full max-w-lg p-5 sm:p-6 shadow-xl dark:shadow-2xl dark:shadow-black/80 space-y-5 animate-in fade-in zoom-in-95 duration-200 my-auto text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-border-subtle">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-primary to-accent p-0.5 shadow-lg shadow-primary/20 flex-shrink-0">
                  <div className="w-full h-full bg-surface-card rounded-[14px] flex items-center justify-center text-primary-light font-bold text-xl overflow-hidden">
                    {userProfile?.avatar ? (
                      <img src={userProfile.avatar} alt={userProfile.name} className="w-full h-full object-cover" />
                    ) : userProfile?.name ? (
                      userProfile.name.charAt(0).toUpperCase()
                    ) : (
                      'U'
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-ink tracking-tight truncate">
                    {userProfile?.name || 'Alex Mercer'}
                  </h3>
                  <p className="text-xs text-primary-light font-medium truncate">
                    {userProfile?.role || 'Full-Stack Systems Engineer'}
                  </p>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 font-mono">
                    <span className={`w-1.5 h-1.5 rounded-full inline-block ${authUserEmail ? 'bg-emerald' : 'bg-slate-500'}`}></span>
                    <span>{authUserEmail ? 'Signed in' : 'Guest mode'}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowUserInfoModal(false)}
                className="text-slate-400 hover:text-ink p-1.5 rounded-lg hover:bg-surface-elevated transition-colors"
                aria-label="Close user info"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Summary Stats */}
            <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-surface-card border border-border-subtle text-center font-mono">
              <div className="p-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Today</div>
                <div className="text-base font-bold text-ink tabular-nums">{completedTasks}/{todaysTasks.length}</div>
              </div>
              <div className="p-2 border-x border-border-subtle">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Skills</div>
                <div className="text-base font-bold text-primary-light tabular-nums">{skills.length}</div>
              </div>
              <div className="p-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Active Days</div>
                <div className="text-base font-bold text-emerald tabular-nums">
                  {Array.from(new Set(tasks.filter(t => t.completed).map(t => t.date))).length}
                </div>
              </div>
            </div>

            {/* User Bio & Daily Energy Rhythm */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 uppercase tracking-wider">
                <FileText size={14} className="text-accent" />
                <span>Routine Context & Preferences</span>
              </div>
              <div className="p-3 rounded-lg bg-dark/60 border border-border-subtle text-xs text-slate-300 leading-relaxed max-h-32 overflow-y-auto">
                {userProfile?.bio || 'Peak morning focus from 8-11:30am. Daily late afternoon workout. Evening for asynchronous deep research.'}
              </div>
            </div>

            {/* Long-Term Strategic Goals */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 uppercase tracking-wider">
                <Target size={14} className="text-emerald" />
                <span>Long-Term Horizons & Ambitions</span>
              </div>
              <div className="p-3 rounded-lg bg-dark/60 border border-border-subtle text-xs text-slate-300 leading-relaxed max-h-32 overflow-y-auto">
                {userProfile?.longTermGoals || 'Lead autonomous AI systems engineering, build high-impact personal workflows, and complete a full marathon.'}
              </div>
            </div>

            {/* Account row */}
            {(onSignIn || onSignOut) && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surface-card border border-border-subtle text-xs">
                <div className="min-w-0">
                  <span className="text-slate-500 block text-[10px] uppercase tracking-wider font-mono">Account</span>
                  <span className="text-ink font-medium truncate block">
                    {authUserEmail || 'Not signed in'}
                  </span>
                </div>
                {authUserEmail && onSignOut ? (
                  <button
                    onClick={() => {
                      setShowUserInfoModal(false);
                      onSignOut();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-surface-elevated hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
                  >
                    <LogOut size={13} />
                    <span>Sign out</span>
                  </button>
                ) : onSignIn ? (
                  <button
                    onClick={() => {
                      setShowUserInfoModal(false);
                      onSignIn();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-xs font-semibold transition-colors"
                  >
                    <LogIn size={13} />
                    <span>Sign in with Google</span>
                  </button>
                ) : null}
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-border-subtle">
              <button
                onClick={handleGoToFullProfile}
                className="flex-1 bg-primary hover:bg-primary-hover text-white py-2.5 px-4 rounded-[10px] text-xs font-semibold transition-colors flex items-center justify-center gap-2 min-h-[44px]"
              >
                <span>Edit & Manage Profile</span>
                <ExternalLink size={13} />
              </button>
              <button
                onClick={() => setShowUserInfoModal(false)}
                className="bg-surface-elevated hover:bg-slate-700 text-slate-300 py-2.5 px-4 rounded-[10px] text-xs font-medium transition-colors min-h-[44px]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
