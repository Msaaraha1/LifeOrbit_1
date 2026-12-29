import React, { useState, useEffect, useRef } from 'react';
import { 
  User, 
  Save, 
  Target, 
  FileText, 
  Briefcase, 
  CheckCircle, 
  Edit3, 
  CheckCircle2, 
  Calendar, 
  Sparkles, 
  Award,
  Camera,
  Upload,
  Trash2,
  Image as ImageIcon,
  RotateCcw,
  LogIn,
  LogOut
} from 'lucide-react';
import { UserProfile, Task, Skill, Goal } from '../types';

interface ProfilePageProps {
  userProfile: UserProfile;
  setUserProfile: (profile: UserProfile) => void;
  tasks?: Task[];
  goals?: Goal[];
  skills?: Skill[];
  onResetAllData?: () => void;
  authUserEmail?: string | null;
  onSignIn?: () => void;
  onSignOut?: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ 
  userProfile, 
  setUserProfile,
  tasks = [],
  goals = [],
  skills = [],
  onResetAllData,
  authUserEmail = null,
  onSignIn,
  onSignOut
}) => {
  const [formData, setFormData] = useState<UserProfile>(userProfile);
  const [isEditing, setIsEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDirty =
    formData.name !== userProfile.name ||
    formData.role !== userProfile.role ||
    formData.bio !== userProfile.bio ||
    formData.longTermGoals !== userProfile.longTermGoals;

  useEffect(() => {
    if (!isEditing) {
      setFormData(userProfile);
    }
  }, [userProfile, isEditing]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setSaved(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Downscale image to max 256x256 to ensure optimal storage in localStorage
        const canvas = document.createElement('canvas');
        const MAX_DIM = 256;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          
          setFormData(prev => ({ ...prev, avatar: compressedDataUrl }));
          setUserProfile({ ...userProfile, avatar: compressedDataUrl });
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    // Reset file input so same file can be reselected if desired
    e.target.value = '';
  };

  const handleRemovePhoto = () => {
    setFormData(prev => ({ ...prev, avatar: '' }));
    setUserProfile({ ...userProfile, avatar: '' });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleSelectPresetAvatar = (avatarSvgUri: string) => {
    setFormData(prev => ({ ...prev, avatar: avatarSvgUri }));
    setUserProfile({ ...userProfile, avatar: avatarSvgUri });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleToggleEdit = () => {
    if (isEditing) {
      // Discarding unsaved edits keeps banner and header synced with saved profile
      setFormData(userProfile);
      setIsEditing(false);
    } else {
      setFormData(userProfile);
      setIsEditing(true);
    }
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned: UserProfile = {
      ...userProfile,
      ...formData,
      name: formData.name.trim() || userProfile.name,
      role: formData.role.trim(),
      bio: formData.bio,
      longTermGoals: formData.longTermGoals,
      avatar: userProfile.avatar
    };
    setUserProfile(cleaned);
    setFormData(cleaned);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      setIsEditing(false);
    }, 1200);
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const todaysTasks = tasks.filter(t => t.date === todayStr);
  const completedTasks = todaysTasks.filter(t => t.completed).length;
  const activeDateSet = new Set<string>();
  tasks.filter(t => t.completed && t.date).forEach(t => activeDateSet.add(t.date));
  goals.forEach(g => {
    if (g.completedDates && g.completedDates.length > 0) {
      g.completedDates.forEach(d => activeDateSet.add(d));
    } else if (g.completed && g.targetDate) {
      activeDateSet.add(g.targetDate);
    }
  });
  const streak = activeDateSet.size;

  // Preset artistic avatars for quick 1-click selection (URL-encoded for all browsers)
  const makeAvatarUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const presetAvatars = [
    {
      id: 'astronomer',
      name: 'Stargazer',
      svg: makeAvatarUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#1E2128"/><circle cx="50" cy="40" r="18" fill="#E59819"/><path d="M22 85 C22 65, 78 65, 78 85" fill="#DE6437"/><circle cx="75" cy="25" r="4" fill="#FAF7F2"/></svg>')
    },
    {
      id: 'architect',
      name: 'Architect',
      svg: makeAvatarUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#1E2128"/><circle cx="50" cy="40" r="18" fill="#22A374"/><path d="M20 86 C25 66, 75 66, 80 86" fill="#19875E"/><polygon points="50,15 54,23 46,23" fill="#FAF7F2"/></svg>')
    },
    {
      id: 'strategist',
      name: 'Strategist',
      svg: makeAvatarUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#1E2128"/><circle cx="50" cy="40" r="18" fill="#F8C268"/><path d="M24 85 C24 67, 76 67, 76 85" fill="#C87E0A"/><rect x="42" y="32" width="16" height="4" rx="2" fill="#141618"/></svg>')
    },
    {
      id: 'explorer',
      name: 'Voyager',
      svg: makeAvatarUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#1E2128"/><circle cx="50" cy="40" r="18" fill="#DE6437"/><path d="M20 85 C25 68, 75 68, 80 85" fill="#E59819"/><circle cx="30" cy="25" r="3" fill="#22A374"/></svg>')
    }
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Hidden File Input for Image Upload */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleImageUpload} 
        accept="image/*" 
        className="hidden" 
        aria-label="Upload profile photo"
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">Settings &amp; Profile</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Update your name, photo, daily schedule preferences, and account settings.
          </p>
        </div>

        <button
          onClick={handleToggleEdit}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors self-start sm:self-auto min-h-[40px] ${
            isEditing 
              ? 'bg-surface-elevated text-ink hover:bg-slate-700 border border-border'
              : 'bg-primary hover:bg-primary-hover text-white shadow-sm'
          }`}
        >
          <Edit3 size={14} />
          <span>{isEditing ? "View Profile" : "Edit Profile"}</span>
        </button>
      </div>

      {/* User Information Showcase Display */}
      <div className="bg-surface rounded-2xl border border-border-subtle overflow-hidden shadow-md dark:shadow-lg dark:shadow-black/20">
        {/* Profile Card Header Banner */}
        <div className="p-6 sm:p-8 bg-gradient-to-br from-surface-card to-surface border-b border-border-subtle">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            {/* Interactive Photo / Avatar Zone */}
            <div className="relative group">
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-primary to-accent p-0.5 flex-shrink-0 shadow-lg shadow-primary/20 cursor-pointer overflow-hidden transition-transform group-hover:scale-105"
                title="Click to upload/change photo"
              >
                <div className="w-full h-full bg-surface-card rounded-[14px] flex items-center justify-center text-primary-light font-bold text-2xl overflow-hidden relative">
                  {userProfile.avatar ? (
                    <img 
                      src={userProfile.avatar} 
                      alt={userProfile.name || 'User Photo'} 
                      className="w-full h-full object-cover"
                    />
                  ) : userProfile.name ? (
                    userProfile.name.charAt(0).toUpperCase()
                  ) : (
                    <User size={32} />
                  )}

                  {/* Hover Camera Overlay */}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <Camera size={20} />
                  </div>
                </div>
              </div>

              {/* Floating Camera Button badge */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-surface-elevated border border-border text-primary-light hover:text-ink shadow-md hover:bg-slate-700 transition-colors"
                title="Upload Photo from device"
                aria-label="Upload Photo"
              >
                <Camera size={13} />
              </button>
            </div>

            {/* Core Info */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                <h3 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
                  {userProfile.name || 'Alex Mercer'}
                </h3>
                {authUserEmail && (
                  <span className="inline-flex items-center text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald/12 text-emerald">
                    Signed in
                  </span>
                )}
                {isEditing && isDirty && (
                  <span className="inline-flex items-center text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber/15 text-amber">
                    Unsaved changes — click Save below
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-400 font-medium mb-3">
                {userProfile.role || 'Full-Stack Systems Engineer'}
              </p>

              {/* Quick photo controls */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-surface-elevated hover:bg-slate-700 text-ink border border-border-subtle text-xs transition-colors"
                >
                  <Upload size={12} className="text-slate-400" />
                  <span>{userProfile.avatar ? "Change Photo" : "Upload Photo"}</span>
                </button>
                {userProfile.avatar && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] bg-rose/10 hover:bg-rose/20 text-rose border border-rose/20 text-xs transition-colors"
                  >
                    <Trash2 size={12} />
                    <span>Remove Photo</span>
                  </button>
                )}
              </div>

              {/* Quick stats */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-slate-400 font-mono tabular-nums">
                <span className="flex items-center gap-1.5">
                  <Calendar size={13} className="text-slate-500" />
                  <span>{streak} active {streak === 1 ? 'day' : 'days'}</span>
                </span>
                <span>·</span>
                <span className="flex items-center gap-1.5">
                  <Award size={13} className="text-slate-500" />
                  <span>{skills.length} {skills.length === 1 ? 'skill' : 'skills'} saved</span>
                </span>
                <span>·</span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-slate-500" />
                  <span>{completedTasks} done today</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* User Details Display Sections (When not in editing mode) */}
        {!isEditing ? (
          <div className="p-6 sm:p-8 space-y-5">
            {/* Bio & Focus Times */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                <FileText size={15} className="text-slate-400" />
                <span>Best Focus Times &amp; Routine Notes</span>
              </div>
              <div className="p-4 rounded-2xl bg-surface-card border border-border-subtle text-xs sm:text-sm text-slate-300 leading-relaxed">
                {formData.bio || "Morning focus between 8:00 AM and 11:30 AM for important work. A short workout in the afternoon, and reading or rest in the evening."}
              </div>
            </div>

            {/* Long-Term Goals */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                <Target size={15} className="text-slate-400" />
                <span>Long-Term Goals</span>
              </div>
              <div className="p-4 rounded-2xl bg-surface-card border border-border-subtle text-xs sm:text-sm text-slate-300 leading-relaxed">
                {formData.longTermGoals || "Build a calm, consistent daily routine, grow my core skills, and stay active each week."}
              </div>
            </div>

            {/* Helpful note */}
            <div className="p-4 rounded-2xl bg-dark/40 border border-border-subtle flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-400">
                <Sparkles size={14} className="text-slate-400 flex-shrink-0" />
                <span>We use these notes to personalize your daily schedule and career ideas.</span>
              </div>
              <button
                onClick={() => setIsEditing(true)}
                className="text-primary hover:text-primary-hover font-semibold text-xs whitespace-nowrap"
              >
                Edit your notes →
              </button>
            </div>
          </div>
        ) : (
          /* Editable Form */
          <form onSubmit={handleSave} className="p-6 sm:p-8 space-y-5">
            {/* Photo Selection Controls */}
            <div className="p-4 rounded-2xl bg-surface-card border border-border-subtle space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <ImageIcon size={14} className="text-slate-400" />
                  <span>Profile Photo</span>
                </div>
                {userProfile.avatar && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="text-[11px] text-rose hover:underline flex items-center gap-1"
                  >
                    <Trash2 size={11} />
                    <span>Reset to Initial</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 rounded-[10px] bg-surface-elevated hover:bg-slate-700 text-ink text-xs font-medium border border-border transition-colors min-h-[40px]"
                >
                  <Upload size={14} className="text-slate-400" />
                  <span>Choose Photo (PNG, JPG, WebP)</span>
                </button>
                <span className="text-[11px] text-slate-500">
                  {authUserEmail
                    ? 'Resized automatically and saved to your account.'
                    : 'Resized automatically and saved in this browser.'}
                </span>
              </div>

              {/* Preset Avatar Selection */}
              <div className="pt-2 border-t border-border-subtle/60">
                <span className="block text-[11px] text-slate-400 mb-2">Or pick an avatar:</span>
                <div className="flex items-center gap-3">
                  {presetAvatars.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPresetAvatar(preset.svg)}
                      className="w-10 h-10 rounded-[10px] overflow-hidden border-2 border-border-subtle hover:border-primary transition-all p-0.5 bg-dark"
                      title={preset.name}
                    >
                      <img src={preset.svg} alt={preset.name} className="w-full h-full object-cover rounded-[8px]" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Display Name
              </label>
              <input
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="w-full bg-dark text-ink border border-border rounded-[10px] px-3.5 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                placeholder="Your name"
                required
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-1.5">
                <Briefcase size={14} className="text-slate-400" />
                <span>Current Role or Focus</span>
              </label>
              <input
                name="role"
                value={formData.role}
                onChange={handleChange}
                className="w-full bg-dark text-ink border border-border rounded-[10px] px-3.5 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none placeholder-slate-500 transition-colors"
                placeholder="e.g., Designer, student"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-1.5">
                <FileText size={14} className="text-slate-400" />
                <span>Best Focus Times &amp; Routine Notes</span>
              </label>
              <p className="text-[11px] text-slate-400 mb-1.5 leading-relaxed">
                Used to arrange your daily schedule around when you feel most focused and when you prefer to rest.
              </p>
              <textarea
                name="bio"
                value={formData.bio}
                onChange={handleChange}
                rows={3}
                className="w-full bg-dark text-ink border border-border rounded-[10px] p-3 text-xs focus:border-primary focus:ring-1 focus:ring-primary outline-none placeholder-slate-500 transition-colors leading-relaxed"
                placeholder="Best focus hours..."
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-1.5">
                <Target size={14} className="text-slate-400" />
                <span>Long-Term Goals</span>
              </label>
              <p className="text-[11px] text-slate-400 mb-1.5 leading-relaxed">
                Used in Career Ideas and goal planning so your daily steps support what matters most to you.
              </p>
              <textarea
                name="longTermGoals"
                value={formData.longTermGoals}
                onChange={handleChange}
                rows={3}
                className="w-full bg-dark text-ink border border-border rounded-[10px] p-3 text-xs focus:border-primary focus:ring-1 focus:ring-primary outline-none placeholder-slate-500 transition-colors leading-relaxed"
                placeholder="Your main goals..."
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-3">
              <button
                type="submit"
                className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 rounded-[10px] text-xs transition-colors shadow-sm min-h-[44px]"
              >
                {saved ? (
                  <>
                    <CheckCircle size={15} className="text-white" />
                    <span>Saved!</span>
                  </>
                ) : (
                  <>
                    <Save size={15} />
                    <span>Save Changes</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleEdit}
                className="bg-surface-elevated hover:bg-slate-700 text-ink px-5 py-2.5 rounded-[10px] text-xs font-medium border border-border transition-colors min-h-[44px]"
              >
                {isDirty ? 'Cancel' : 'Done'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Account & Data Controls */}
      <div className="bg-surface rounded-2xl border border-border-subtle p-5 sm:p-6 space-y-5">
        {(onSignIn || onSignOut) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border-subtle">
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-semibold text-ink">Account</h3>
              <p className="text-xs text-slate-400 leading-relaxed truncate">
                {authUserEmail
                  ? `Signed in as ${authUserEmail}`
                  : 'Sign in with Google to save and sync your data across devices.'}
              </p>
            </div>
            {authUserEmail && onSignOut ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-surface-elevated hover:bg-slate-700 text-ink border border-border text-xs font-medium transition-colors whitespace-nowrap self-start sm:self-auto min-h-[40px]"
              >
                <LogOut size={13} />
                <span>Sign out</span>
              </button>
            ) : onSignIn ? (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-xs font-semibold transition-colors whitespace-nowrap self-start sm:self-auto min-h-[40px] shadow-sm"
              >
                <LogIn size={13} />
                <span>Sign in with Google</span>
              </button>
            ) : null}
          </div>
        )}

        {onResetAllData && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-ink">Data &amp; Reset</h3>
              <p className="text-xs text-slate-400 leading-relaxed max-w-md">
                {authUserEmail
                  ? 'Your tasks, goals, skills, profile, and photo are saved to your account. Reset below to clear everything and start fresh.'
                  : 'Your tasks, goals, skills, profile, and photo are saved in this browser so reloading won\u2019t lose your progress. Reset below to clear everything and start fresh.'}
              </p>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-rose/10 hover:bg-rose/20 text-rose border border-rose/20 text-xs font-semibold transition-colors whitespace-nowrap self-start sm:self-auto min-h-[40px]"
              >
                <RotateCcw size={13} />
                <span>Reset All Data</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 self-start sm:self-auto flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                    setIsEditing(false);
                  }}
                  className="px-3.5 py-2 rounded-[10px] bg-rose hover:opacity-90 text-white text-xs font-semibold transition-opacity whitespace-nowrap min-h-[40px]"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3.5 py-2 rounded-[10px] bg-surface-elevated hover:bg-slate-700 text-ink border border-border text-xs font-medium transition-colors whitespace-nowrap min-h-[40px]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
