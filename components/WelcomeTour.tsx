import React, { useEffect } from 'react';
import {
  X,
  ArrowRight,
  ArrowLeft,
  Calendar,
  Target,
  Brain,
  User,
  Sparkles,
  CheckCircle2,
  Clock,
  Copy,
  Sun
} from 'lucide-react';
import { AppView } from '../types';

interface WelcomeTourProps {
  isOpen: boolean;
  stepIndex: number;
  onStepChange: (index: number) => void;
  onClose: (markCompleted: boolean) => void;
  onNavigate: (view: AppView) => void;
  onFinishToPlanner: () => void;
}

interface TourStep {
  view: AppView;
  badge: string;
  title: string;
  description: string;
  icon: React.FC<{ size?: number; className?: string }>;
  highlights: Array<{
    title: string;
    detail: string;
  }>;
  showFlow?: boolean;
}

const TOUR_STEPS: TourStep[] = [
  {
    view: AppView.DASHBOARD,
    badge: 'Welcome',
    title: 'How LifeOrbit Works',
    description:
      'A simple daily companion that turns your goals into an easy schedule, tracks your habits, and helps you discover your strengths.',
    icon: Sparkles,
    showFlow: true,
    highlights: [
      {
        title: '1. Start in Daily Routine',
        detail: 'List what you need to do today—each task gets its own time block with clear start and end times.'
      },
      {
        title: '2. Follow & Check Off',
        detail: 'Work through your day with breaks, meals, and rest already built in. Your Overview updates automatically.'
      },
      {
        title: '3. Track & Grow',
        detail: 'Use Goals to build habits and Skills to turn daily notes into strengths and career ideas.'
      }
    ]
  },
  {
    view: AppView.PLANNER,
    badge: 'Step 1 of 4',
    title: 'Daily Routine & Time Blocks',
    description:
      'Plan your entire day in plain, everyday words with both starting and ending times (1–12 AM/PM).',
    icon: Calendar,
    highlights: [
      {
        title: 'Build Schedule automatically',
        detail: 'Type tasks separated by commas (e.g. "Finish Java basics, edit resume, 30 min walk") to split them into separate slots.'
      },
      {
        title: 'Add Task with overlap alerts',
        detail: 'Pick start and end times from 1–12 AM/PM. If times overlap, you get a warning with options to auto-fit or shift later tasks.'
      },
      {
        title: 'Repeat for week',
        detail: 'Happy with your schedule? Copy the entire routine to the next 6 days in one click.'
      }
    ]
  },
  {
    view: AppView.GOALS,
    badge: 'Step 2 of 4',
    title: 'Goals & Milestones',
    description:
      'Keep track of bigger plans alongside your daily routine so nothing slips through the cracks.',
    icon: Target,
    highlights: [
      {
        title: 'Daily, weekly & monthly goals',
        detail: 'Organize short-term chores and long-term milestones in one clean list.'
      },
      {
        title: 'Calendar view',
        detail: 'Click any date on the calendar to review or add goals for that day.'
      },
      {
        title: 'Stay consistent',
        detail: 'Every checked-off task and milestone builds your active days streak on the Overview.'
      }
    ]
  },
  {
    view: AppView.SKILLS,
    badge: 'Step 3 of 4',
    title: 'Skill Intelligence & Careers',
    description:
      'Write a quick note about what you did or learned, and uncover skills you might not realize you are building.',
    icon: Brain,
    highlights: [
      {
        title: 'Analyze your notes',
        detail: 'Turn everyday work, study, or hobbies into a visual list of strengths.'
      },
      {
        title: 'Spot areas to improve',
        detail: 'Get practical suggestions for courses, articles, and exercises.'
      },
      {
        title: 'Explore matching careers',
        detail: 'Once you save skills, view career paths and simple growth plans tailored to them.'
      }
    ]
  },
  {
    view: AppView.PROFILE,
    badge: 'Step 4 of 4',
    title: 'Profile, Theme & Sync',
    description:
      'Personalize your workspace so your daily schedules feel tailored to your real life.',
    icon: User,
    highlights: [
      {
        title: 'Customize your look',
        detail: 'Switch between Light and Dark mode anytime from the top bar.'
      },
      {
        title: 'Make it personal',
        detail: 'Add your name, photo, and preferred routine notes so generated schedules fit you better.'
      },
      {
        title: 'Keep data safe',
        detail: 'Your data saves right in your browser—sign in with Google anytime to sync across devices.'
      }
    ]
  }
];

export const WelcomeTour: React.FC<WelcomeTourProps> = ({
  isOpen,
  stepIndex,
  onStepChange,
  onClose,
  onNavigate,
  onFinishToPlanner
}) => {
  const step = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const Icon = step.icon;

  // Keep the app view behind the tour synced with the current step
  useEffect(() => {
    if (isOpen && step) {
      onNavigate(step.view);
    }
  }, [isOpen, stepIndex]);

  // Keyboard shortcuts (Esc, Left/Right arrows)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose(true);
      } else if (e.key === 'ArrowRight' && !isLast) {
        onStepChange(stepIndex + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        onStepChange(stepIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, stepIndex, isFirst, isLast, onClose, onStepChange]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-tour-title"
      onClick={() => onClose(true)}
    >
      <div
        className="w-full max-w-xl max-h-[calc(100vh-1.5rem)] sm:max-h-[calc(100vh-2rem)] flex flex-col bg-surface border border-border rounded-2xl shadow-xl dark:shadow-2xl dark:shadow-black/70 overflow-hidden my-auto text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Strip */}
        <div className="h-1 w-full bg-surface-elevated flex-shrink-0">
          <div
            className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-300"
            style={{ width: `${((stepIndex + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        {/* Header (always visible, never blocked) */}
        <div className="p-5 sm:p-6 pb-4 flex items-start justify-between gap-4 border-b border-border-subtle flex-shrink-0 bg-surface">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-[12px] bg-primary/12 border border-primary/25 text-primary flex items-center justify-center flex-shrink-0">
              <Icon size={20} />
            </div>
            <div className="min-w-0">
              <span className="inline-block text-[11px] font-mono uppercase tracking-wider text-primary-light font-semibold">
                {step.badge}
              </span>
              <h2
                id="welcome-tour-title"
                className="text-lg sm:text-xl font-bold text-ink tracking-tight mt-0.5"
              >
                {step.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onClose(true)}
            className="p-1.5 rounded-[10px] text-slate-400 hover:text-ink hover:bg-surface-elevated transition-colors flex-shrink-0"
            aria-label="Close tour"
            title="Skip tour"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
          <p className="text-sm text-slate-300 leading-relaxed">
            {step.description}
          </p>

          {/* Compact Visual Flow Diagram on Welcome Step */}
          {step.showFlow && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {[
                { label: 'Plan Day', sub: 'Add goals', icon: Calendar },
                { label: 'Time Blocks', sub: '1–12 AM/PM', icon: Clock },
                { label: 'Repeat Week', sub: 'One click', icon: Copy },
                { label: 'Track Growth', sub: 'Check off', icon: Sun },
              ].map((node, idx) => {
                const NodeIcon = node.icon;
                return (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-surface-card border border-border-subtle text-center"
                  >
                    <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary mx-auto flex items-center justify-center mb-1.5">
                      <NodeIcon size={14} />
                    </div>
                    <div className="text-xs font-semibold text-ink leading-tight">{node.label}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{node.sub}</div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Key Highlights */}
          <div className="space-y-2.5">
            {step.highlights.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3 rounded-xl bg-surface-card border border-border-subtle"
              >
                <CheckCircle2 size={16} className="text-emerald flex-shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Navigation (always visible, never blocked) */}
        <div className="p-4 sm:px-6 bg-surface-card/70 border-t border-border-subtle flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          {/* Progress Dots */}
          <div className="flex items-center gap-1.5" aria-label={`Step ${stepIndex + 1} of ${TOUR_STEPS.length}`}>
            {TOUR_STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onStepChange(idx)}
                className={`h-2 rounded-full transition-all duration-200 ${
                  idx === stepIndex
                    ? 'w-6 bg-primary'
                    : 'w-2 bg-border-strong hover:bg-slate-500'
                }`}
                aria-label={`Go to step ${idx + 1}`}
              />
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {!isLast ? (
              <button
                type="button"
                onClick={() => onClose(true)}
                className="px-3 py-2 rounded-[10px] text-xs font-medium text-slate-400 hover:text-ink hover:bg-surface-elevated transition-colors"
              >
                Skip
              </button>
            ) : null}

            {!isFirst && (
              <button
                type="button"
                onClick={() => onStepChange(stepIndex - 1)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] text-xs font-medium text-ink bg-surface-elevated hover:bg-slate-700 border border-border transition-colors"
              >
                <ArrowLeft size={13} />
                <span>Back</span>
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onFinishToPlanner}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-xs font-semibold bg-primary hover:bg-primary-hover text-white transition-colors shadow-sm"
              >
                <span>Plan My First Day</span>
                <ArrowRight size={13} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStepChange(stepIndex + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-xs font-semibold bg-primary hover:bg-primary-hover text-white transition-colors shadow-sm"
              >
                <span>Next</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
