import React, { useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { Layout } from './components/Layout';
import { DailyPlanner } from './components/DailyPlanner';
import { SkillDiscovery } from './components/SkillDiscovery';
import { Dashboard } from './components/Dashboard';
import { GoalTracker } from './components/GoalTracker';
import { ProfilePage } from './components/ProfilePage';
import { WelcomeTour } from './components/WelcomeTour';
import { AppView, Task, Skill, Goal, UserProfile } from './types';
import { auth, authFetch, signInWithGoogle, logOut } from './src/lib/firebase.ts';

const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Alex Mercer',
  role: 'Full-Stack Systems Engineer',
  bio: 'Morning peak focus between 8:00 AM - 11:30 AM for high-leverage architectural design. Dedicated 45m workout in late afternoon. Evening reserved for skill discovery, reading, and deep learning synthesis.',
  longTermGoals: 'Lead autonomous engineering architectures, publish open-source research on multi-agent intelligence, and run a sub-3:30 marathon in 2026.',
  avatar: ''
};

function App() {
  const [currentView, setCurrentView] = useState<AppView>(AppView.DASHBOARD);

  const readStoredJSON = <T,>(key: string, fallback: T): T => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? (JSON.parse(saved) as T) : fallback;
    } catch (e) {
      console.error(`Error reading ${key} from localStorage:`, e);
      return fallback;
    }
  };

  const writeStoredJSON = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error(`Error saving ${key} to localStorage:`, e);
    }
  };

  // Auth State
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudHydratedUid, setCloudHydratedUid] = useState<string | null>(null);
  const skipNextSyncRef = useRef({
    tasks: false,
    skills: false,
    goals: false,
    profile: false,
    theme: false,
  });

  const manualThemeChangedRef = useRef(false);

  const applyThemeToDocument = (next: 'dark' | 'light') => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(next);
    root.setAttribute('data-theme', next);
    root.style.colorScheme = next;
    if (document.body) {
      document.body.classList.remove('light', 'dark');
      document.body.classList.add(next);
    }
    try {
      localStorage.setItem('lifeorbit_theme', next);
    } catch (e) {
      console.error('Error saving theme preference:', e);
    }
  };

  // Theme State (Dark default, persisted across sessions & users.theme)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('lifeorbit_theme');
      return saved === 'light' || saved === 'dark' ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const toggleTheme = () => {
    const next: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    manualThemeChangedRef.current = true;
    applyThemeToDocument(next);
    setTheme(next);
    if (authUser && cloudHydratedUid === authUser.uid) {
      skipNextSyncRef.current.theme = true;
      authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ theme: next }),
      }).catch((err) => console.error('Theme save failed:', err));
    }
  };

  // Shared Date State
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  // State hydrated from localStorage when signed out, or PostgreSQL when signed in
  const [tasks, setTasks] = useState<Task[]>(() => {
    const loadedTasks = readStoredJSON<any[]>('lifeorbit_tasks', []);
    const today = new Date().toISOString().split('T')[0];
    return Array.isArray(loadedTasks)
      ? loadedTasks.map((t: any) => ({
          ...t,
          date: t.date || today,
          isRoutine: t.isRoutine !== undefined ? t.isRoutine : true
        }))
      : [];
  });

  const [skills, setSkills] = useState<Skill[]>(() => {
    const loaded = readStoredJSON<Skill[]>('lifeorbit_skills', []);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [goals, setGoals] = useState<Goal[]>(() => {
    const loaded = readStoredJSON<Goal[]>('lifeorbit_goals', []);
    return Array.isArray(loaded) ? loaded : [];
  });

  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const parsed = readStoredJSON<Partial<UserProfile> | null>('lifeorbit_profile', null);
    if (parsed && parsed.name && parsed.name.trim() !== '') {
      return {
        name: parsed.name,
        role: parsed.role || 'Member',
        bio: parsed.bio || '',
        longTermGoals: parsed.longTermGoals || '',
        avatar: parsed.avatar || ''
      };
    }
    return DEFAULT_USER_PROFILE;
  });

  // Guided Tour State (auto-shows once for fresh users who have not completed it yet)
  const [showTour, setShowTour] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  useEffect(() => {
    try {
      const completed = localStorage.getItem('lifeorbit_tour_completed');
      const localTasks = readStoredJSON<Task[]>('lifeorbit_tasks', []);
      const localGoals = readStoredJSON<Goal[]>('lifeorbit_goals', []);
      const localSkills = readStoredJSON<Skill[]>('lifeorbit_skills', []);
      const hasAnyData =
        (Array.isArray(localTasks) && localTasks.length > 0) ||
        (Array.isArray(localGoals) && localGoals.length > 0) ||
        (Array.isArray(localSkills) && localSkills.length > 0);
      if (!completed && !hasAnyData) {
        setShowTour(true);
        setTourStep(0);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleOpenTour = () => {
    setTourStep(0);
    setShowTour(true);
  };

  const handleCloseTour = (markCompleted: boolean) => {
    setShowTour(false);
    if (markCompleted) {
      try {
        localStorage.setItem('lifeorbit_tour_completed', 'true');
      } catch {
        // Ignore storage access errors
      }
    }
  };

  const handleFinishTourToPlanner = () => {
    handleCloseTour(true);
    setCurrentView(AppView.PLANNER);
  };

  // Subscribe to Firebase Auth state and load PostgreSQL workspace on sign-in
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthError(null);

      if (!user) {
        setCloudHydratedUid(null);
        return;
      }

      try {
        const res = await authFetch('/api/data');
        if (!res.ok) {
          throw new Error('Could not load your account data.');
        }
        const data = await res.json();

        const serverEmpty =
          (!data.tasks || data.tasks.length === 0) &&
          (!data.goals || data.goals.length === 0) &&
          (!data.skills || data.skills.length === 0);

        const localTasks = readStoredJSON<Task[]>('lifeorbit_tasks', []);
        const localGoals = readStoredJSON<Goal[]>('lifeorbit_goals', []);
        const localSkills = readStoredJSON<Skill[]>('lifeorbit_skills', []);
        const hasLocalData =
          (Array.isArray(localTasks) && localTasks.length > 0) ||
          (Array.isArray(localGoals) && localGoals.length > 0) ||
          (Array.isArray(localSkills) && localSkills.length > 0);

        const localProfile = readStoredJSON<Partial<UserProfile> | null>('lifeorbit_profile', null);
        const hasCustomLocalProfile =
          localProfile &&
          typeof localProfile.name === 'string' &&
          localProfile.name.trim() !== '' &&
          localProfile.name !== DEFAULT_USER_PROFILE.name;

        let savedLocalTheme: 'light' | 'dark' | null = null;
        try {
          const rawTheme = localStorage.getItem('lifeorbit_theme');
          if (rawTheme === 'light' || rawTheme === 'dark') {
            savedLocalTheme = rawTheme;
          }
        } catch {
          // Ignore storage access errors
        }

        if (serverEmpty && (hasLocalData || hasCustomLocalProfile)) {
          // Import existing browser items (including chosen theme) into the user's new cloud account once
          await Promise.all([
            Array.isArray(localTasks) && localTasks.length > 0
              ? authFetch('/api/tasks', {
                  method: 'PUT',
                  body: JSON.stringify({ tasks: localTasks }),
                })
              : Promise.resolve(),
            Array.isArray(localGoals) && localGoals.length > 0
              ? authFetch('/api/goals', {
                  method: 'PUT',
                  body: JSON.stringify({ goals: localGoals }),
                })
              : Promise.resolve(),
            Array.isArray(localSkills) && localSkills.length > 0
              ? authFetch('/api/skills', {
                  method: 'PUT',
                  body: JSON.stringify({ skills: localSkills }),
                })
              : Promise.resolve(),
            authFetch('/api/profile', {
              method: 'PUT',
              body: JSON.stringify({
                ...(hasCustomLocalProfile ? localProfile : {}),
                ...(savedLocalTheme ? { theme: savedLocalTheme } : {}),
              }),
            }),
          ]);
        } else {
          skipNextSyncRef.current = {
            tasks: true,
            skills: true,
            goals: true,
            profile: true,
            theme: true,
          };
          setTasks(Array.isArray(data.tasks) ? data.tasks : []);
          setGoals(Array.isArray(data.goals) ? data.goals : []);
          setSkills(Array.isArray(data.skills) ? data.skills : []);
          if (data.profile) {
            setUserProfile({
              name: data.profile.name || user.displayName || DEFAULT_USER_PROFILE.name,
              role: data.profile.role || DEFAULT_USER_PROFILE.role,
              bio: data.profile.bio || '',
              longTermGoals: data.profile.longTermGoals || '',
              avatar: data.profile.avatar || ''
            });
          }
          if (manualThemeChangedRef.current) {
            // Respect the user's manual toggle if clicked while cloud data was loading
            skipNextSyncRef.current.theme = false;
          } else if (data.theme === 'light' || data.theme === 'dark') {
            applyThemeToDocument(data.theme);
            setTheme(data.theme);
          }
        }

        setCloudHydratedUid(user.uid);
      } catch (error) {
        console.error('Error hydrating account data:', error);
        setAuthError('Unable to load your saved account data. Please try again.');
      }
    });

    return () => unsubscribe();
  }, []);

  // Persist to localStorage (always provides fast local cache & signed-out persistence)
  useEffect(() => {
    writeStoredJSON('lifeorbit_tasks', tasks);
  }, [tasks]);

  useEffect(() => {
    writeStoredJSON('lifeorbit_skills', skills);
  }, [skills]);

  useEffect(() => {
    writeStoredJSON('lifeorbit_goals', goals);
  }, [goals]);

  useEffect(() => {
    writeStoredJSON('lifeorbit_profile', userProfile);
  }, [userProfile]);

  // Persist changes to PostgreSQL when signed in (debounced)
  useEffect(() => {
    if (!authUser || cloudHydratedUid !== authUser.uid) return;
    if (skipNextSyncRef.current.tasks) {
      skipNextSyncRef.current.tasks = false;
      return;
    }
    const timer = setTimeout(() => {
      authFetch('/api/tasks', {
        method: 'PUT',
        body: JSON.stringify({ tasks }),
      }).catch((err) => console.error('Task save failed:', err));
    }, 350);
    return () => clearTimeout(timer);
  }, [tasks, authUser, cloudHydratedUid]);

  useEffect(() => {
    if (!authUser || cloudHydratedUid !== authUser.uid) return;
    if (skipNextSyncRef.current.goals) {
      skipNextSyncRef.current.goals = false;
      return;
    }
    const timer = setTimeout(() => {
      authFetch('/api/goals', {
        method: 'PUT',
        body: JSON.stringify({ goals }),
      }).catch((err) => console.error('Goal save failed:', err));
    }, 350);
    return () => clearTimeout(timer);
  }, [goals, authUser, cloudHydratedUid]);

  useEffect(() => {
    if (!authUser || cloudHydratedUid !== authUser.uid) return;
    if (skipNextSyncRef.current.skills) {
      skipNextSyncRef.current.skills = false;
      return;
    }
    const timer = setTimeout(() => {
      authFetch('/api/skills', {
        method: 'PUT',
        body: JSON.stringify({ skills }),
      }).catch((err) => console.error('Skill save failed:', err));
    }, 350);
    return () => clearTimeout(timer);
  }, [skills, authUser, cloudHydratedUid]);

  useEffect(() => {
    if (!authUser || cloudHydratedUid !== authUser.uid) return;
    if (skipNextSyncRef.current.profile) {
      skipNextSyncRef.current.profile = false;
      return;
    }
    const timer = setTimeout(() => {
      authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(userProfile),
      }).catch((err) => console.error('Profile save failed:', err));
    }, 350);
    return () => clearTimeout(timer);
  }, [userProfile, authUser, cloudHydratedUid]);

  useEffect(() => {
    if (!authUser || cloudHydratedUid !== authUser.uid) return;
    if (skipNextSyncRef.current.theme) {
      skipNextSyncRef.current.theme = false;
      return;
    }
    if (!manualThemeChangedRef.current) return;
    authFetch('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({ theme }),
    }).catch((err) => console.error('Theme save failed:', err));
  }, [theme, authUser, cloudHydratedUid]);

  // Keep state synced if another tab updates localStorage
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (authUser) return;
      if (e.key === 'lifeorbit_theme') {
        if (e.newValue === 'light' || e.newValue === 'dark') {
          setTheme(e.newValue);
        }
        return;
      }
      if (e.key === 'lifeorbit_tasks') {
        setTasks(readStoredJSON<Task[]>('lifeorbit_tasks', []));
      } else if (e.key === 'lifeorbit_skills') {
        setSkills(readStoredJSON<Skill[]>('lifeorbit_skills', []));
      } else if (e.key === 'lifeorbit_goals') {
        setGoals(readStoredJSON<Goal[]>('lifeorbit_goals', []));
      } else if (e.key === 'lifeorbit_profile') {
        const parsed = readStoredJSON<Partial<UserProfile> | null>('lifeorbit_profile', null);
        setUserProfile(
          parsed && parsed.name && parsed.name.trim() !== ''
            ? {
                name: parsed.name,
                role: parsed.role || 'Member',
                bio: parsed.bio || '',
                longTermGoals: parsed.longTermGoals || '',
                avatar: parsed.avatar || ''
              }
            : DEFAULT_USER_PROFILE
        );
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [authUser]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      const code = error?.code as string | undefined;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        // User intentionally closed or superseded the sign-in popup; no error needed
        return;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError('Your browser blocked the sign-in popup. Please allow popups for this site and try again.');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setAuthError('This domain is not yet authorized for Google Sign-In. Please try from the main app URL or add it in Firebase Auth settings.');
        return;
      }
      console.error('Sign-in failed:', error);
      setAuthError('Sign-in failed. Please try again.');
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await logOut();
    } catch (error) {
      console.error('Sign-out failed:', error);
      setAuthError('Unable to sign out right now.');
    }
  };

  const handleResetAllData = async () => {
    try {
      if (authUser) {
        await authFetch('/api/data', { method: 'DELETE' });
        skipNextSyncRef.current = {
          tasks: true,
          skills: true,
          goals: true,
          profile: true,
          theme: false,
        };
      }
    } catch (error) {
      console.error('Cloud reset failed:', error);
      setAuthError('Unable to reset saved account data right now.');
      return;
    }

    try {
      localStorage.removeItem('lifeorbit_tasks');
      localStorage.removeItem('lifeorbit_skills');
      localStorage.removeItem('lifeorbit_goals');
      localStorage.removeItem('lifeorbit_profile');
    } catch (e) {
      console.error('Error clearing localStorage:', e);
    }
    setTasks([]);
    setSkills([]);
    setGoals([]);
    setUserProfile(DEFAULT_USER_PROFILE);
  };

  return (
    <Layout
      currentView={currentView}
      setCurrentView={setCurrentView}
      userProfile={userProfile}
      tasks={tasks}
      skills={skills}
      theme={theme}
      onToggleTheme={toggleTheme}
      authUserEmail={authUser?.email ?? null}
      onSignIn={handleSignIn}
      onSignOut={handleSignOut}
      authError={authError}
      onDismissAuthError={() => setAuthError(null)}
      onStartTour={handleOpenTour}
    >
      {currentView === AppView.DASHBOARD && (
        <Dashboard
          tasks={tasks}
          setTasks={setTasks}
          skills={skills}
          goals={goals}
          setGoals={setGoals}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          theme={theme}
          onNavigate={setCurrentView}
          onStartTour={handleOpenTour}
        />
      )}
      {currentView === AppView.PLANNER && (
        <DailyPlanner
          tasks={tasks}
          setTasks={setTasks}
          goals={goals}
          setGoals={setGoals}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          userProfile={userProfile}
          onNavigate={setCurrentView}
        />
      )}
      {currentView === AppView.GOALS && (
        <GoalTracker
          goals={goals}
          setGoals={setGoals}
          tasks={tasks}
          setTasks={setTasks}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          onNavigate={setCurrentView}
        />
      )}
      {currentView === AppView.SKILLS && (
        <SkillDiscovery skills={skills} setSkills={setSkills} userProfile={userProfile} />
      )}
      {currentView === AppView.PROFILE && (
        <ProfilePage
          userProfile={userProfile}
          setUserProfile={setUserProfile}
          tasks={tasks}
          goals={goals}
          skills={skills}
          onResetAllData={handleResetAllData}
          authUserEmail={authUser?.email ?? null}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />
      )}
      <WelcomeTour
        isOpen={showTour}
        stepIndex={tourStep}
        onStepChange={setTourStep}
        onClose={handleCloseTour}
        onNavigate={setCurrentView}
        onFinishToPlanner={handleFinishTourToPlanner}
      />
    </Layout>
  );
}

export default App;
