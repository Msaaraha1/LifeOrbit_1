import React from 'react';
import { AppView, Task, Skill, Goal } from '../types';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  Tooltip as RechartsTooltip
} from 'recharts';
import {
  CheckCircle2,
  Award,
  Calendar,
  ArrowRight,
  Zap,
  Target,
  Sparkles,
  Check,
  Plus
} from 'lucide-react';
import { CalendarWidget } from './CalendarWidget';

interface DashboardProps {
  tasks: Task[];
  setTasks?: (tasks: Task[]) => void;
  skills: Skill[];
  goals?: Goal[];
  setGoals?: (goals: Goal[]) => void;
  selectedDate?: Date;
  setSelectedDate?: (date: Date) => void;
  theme?: 'dark' | 'light';
  onNavigate?: (view: AppView) => void;
  onStartTour?: () => void;
}

function splitTimeRange(timeStr: string): { start: string; end: string | null } {
  const parts = timeStr.split(/\s*[-–—]\s*/);
  if (parts.length >= 2) {
    return { start: parts[0].trim(), end: parts[1].trim() };
  }
  return { start: timeStr.trim(), end: null };
}

function parseStartMinutes(timeStr: string): number {
  const first = splitTimeRange(timeStr).start.toUpperCase();
  const m12 = first.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (m12) {
    let h = parseInt(m12[1], 10) % 12;
    if (m12[3] === 'PM') h += 12;
    return h * 60 + parseInt(m12[2], 10);
  }
  const m24 = first.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
  }
  return Number.MAX_SAFE_INTEGER;
}

function isGoalActiveOnDate(goal: Goal, dateStr: string): boolean {
  if (goal.type !== 'daily') return false;
  if (goal.startDate && goal.endDate) {
    return dateStr >= goal.startDate && dateStr <= goal.endDate;
  }
  return goal.targetDate === dateStr;
}

function isGoalDoneOnDate(goal: Goal, dateStr: string): boolean {
  if (goal.startDate && goal.endDate) {
    return Boolean(goal.completedDates?.includes(dateStr));
  }
  return Boolean(goal.completed);
}

function capitalizePhrase(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function getTaskTitleParts(title: string): string[] {
  const parts = title
    .split(/,+/)
    .map(p => capitalizePhrase(p))
    .filter(Boolean);
  return parts.length > 0 ? parts : [capitalizePhrase(title)];
}

function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : plural || `${singular}s`;
}

export const Dashboard: React.FC<DashboardProps> = ({
  tasks,
  setTasks,
  skills,
  goals = [],
  setGoals,
  selectedDate,
  setSelectedDate,
  theme = 'dark',
  onNavigate,
  onStartTour
}) => {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const activeDate = selectedDate || today;
  const activeDateStr = activeDate.toISOString().split('T')[0];
  const isViewingToday = activeDateStr === todayStr;

  // Today's routine tasks
  const todaysTasks = tasks.filter(t => t.date === todayStr);
  const completedTasks = todaysTasks.filter(t => t.completed).length;
  const totalTasks = todaysTasks.length;
  const taskPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Today's daily goals
  const todaysGoals = goals.filter(g => isGoalActiveOnDate(g, todayStr));
  const completedGoalsToday = todaysGoals.filter(g => isGoalDoneOnDate(g, todayStr)).length;
  const totalGoalsToday = todaysGoals.length;
  const goalPercent = totalGoalsToday > 0 ? Math.round((completedGoalsToday / totalGoalsToday) * 100) : 0;

  // Combined today progress for the donut ring
  const combinedTodayTotal = totalTasks + totalGoalsToday;
  const combinedTodayDone = completedTasks + completedGoalsToday;
  const combinedTodayRemaining = Math.max(0, combinedTodayTotal - combinedTodayDone);
  const adherence =
    combinedTodayTotal > 0 ? Math.round((combinedTodayDone / combinedTodayTotal) * 100) : 0;
  const isFullyComplete = combinedTodayTotal > 0 && combinedTodayRemaining === 0;

  // Selected day routine + goals (chronological)
  const selectedDayTasks = [...tasks.filter(t => t.date === activeDateStr && t.isRoutine)].sort(
    (a, b) => parseStartMinutes(a.time) - parseStartMinutes(b.time)
  );
  const selectedDayGoals = goals.filter(g => isGoalActiveOnDate(g, activeDateStr));

  // Unique active days (at least 1 completed task OR completed goal)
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
  const streakLabel =
    streak >= 3 ? 'On track' : streak >= 1 ? 'Started' : 'No streak yet';
  const streakColorClass =
    streak >= 3 ? 'text-emerald font-medium' : streak >= 1 ? 'text-ink font-medium' : 'text-slate-500';

  const toggleTask = (id: string) => {
    if (!setTasks) return;
    setTasks(tasks.map(t => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  const toggleGoal = (id: string, dateStr: string) => {
    if (!setGoals) return;
    setGoals(
      goals.map(g => {
        if (g.id !== id) return g;
        if (g.startDate && g.endDate) {
          const dates = g.completedDates || [];
          const done = dates.includes(dateStr);
          return {
            ...g,
            completedDates: done ? dates.filter(d => d !== dateStr) : [...dates, dateStr]
          };
        }
        return { ...g, completed: !g.completed };
      })
    );
  };

  // Theme-aware chart colors
  const isDark = theme === 'dark';
  const doneColor = isFullyComplete
    ? isDark
      ? '#22A374'
      : '#17855E'
    : isDark
    ? '#E59819'
    : '#C47B09';
  const trackColor = isDark ? '#252930' : '#E6DFD3';
  const chartPrimary = isDark ? '#E59819' : '#C47B09';
  const chartAxisStroke = isDark ? '#5F5950' : '#B8AB98';
  const chartTickColor = isDark ? '#A8A196' : '#5F574B';
  const cursorFill = isDark ? '#1F2227' : '#F1ECE4';
  const tooltipStyle = {
    backgroundColor: isDark ? '#141618' : '#FFFFFF',
    borderColor: isDark ? '#282C32' : '#DBD2C4',
    borderRadius: '10px',
    color: isDark ? '#FAF7F2' : '#1E1A16',
    fontSize: '12px',
    boxShadow: isDark
      ? '0 10px 15px -3px rgba(0, 0, 0, 0.4)'
      : '0 10px 20px -5px rgba(30, 26, 22, 0.12)'
  };

  // Seamless ring at 0% and 100%
  const rawDonutData = [
    { key: 'done', name: 'Completed', value: combinedTodayDone, color: doneColor },
    { key: 'remaining', name: 'Remaining', value: combinedTodayRemaining, color: trackColor }
  ];
  const donutData = rawDonutData.filter(d => d.value > 0);
  const donutPadding = donutData.length > 1 ? 3 : 0;

  const skillData = skills.map(s => ({
    name: s.name.length > 11 ? s.name.substring(0, 10) + '…' : s.name,
    fullName: s.name,
    score: s.proficiency,
    category: s.category
  }));

  const isBrandNew = tasks.length === 0 && skills.length === 0 && goals.length === 0;
  const formattedToday = today.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  const skillsRemaining = Math.max(0, 3 - skills.length);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Header (single date location + properly paired primary CTA) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-border-subtle">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-400">{formattedToday}</p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink mt-0.5">
            Overview
          </h1>
        </div>

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate(AppView.PLANNER)}
            className="inline-flex items-center justify-center gap-1.5 bg-primary hover:bg-primary-hover text-white px-4 py-2 rounded-[10px] text-xs font-semibold transition-colors shadow-sm whitespace-nowrap flex-shrink-0 min-h-[38px]"
          >
            {totalTasks === 0 ? (
              <>
                <Plus size={15} />
                <span>Add Task</span>
              </>
            ) : (
              <>
                <span>Open Routine</span>
                <ArrowRight size={14} />
              </>
            )}
          </button>
        )}
      </div>

      {/* First-Time Getting Started Guide */}
      {isBrandNew && onNavigate && (
        <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-border-subtle space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles size={17} className="text-slate-400 flex-shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-ink">Start in 3 quick steps</h2>
                <p className="text-xs text-slate-400">
                  Pick any card below to build your first routine, goal, or skill profile.
                </p>
              </div>
            </div>
            {onStartTour && (
              <button
                type="button"
                onClick={onStartTour}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-hover transition-colors whitespace-nowrap"
              >
                <span>Take a quick tour</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onNavigate(AppView.PLANNER)}
              className="text-left p-3.5 rounded-2xl bg-surface-card border border-border-subtle hover:border-border transition-colors group"
            >
              <div className="flex items-center justify-between mb-1 text-xs text-slate-500">
                <span className="font-mono">01 · Daily Plan</span>
                <ArrowRight size={13} className="text-slate-500 group-hover:text-ink transition-colors" />
              </div>
              <p className="text-sm font-semibold text-ink">Build today&apos;s schedule</p>
              <p className="text-xs text-slate-400 mt-0.5">Split tasks into clear 1–12 AM/PM time blocks.</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(AppView.GOALS)}
              className="text-left p-3.5 rounded-2xl bg-surface-card border border-border-subtle hover:border-border transition-colors group"
            >
              <div className="flex items-center justify-between mb-1 text-xs text-slate-500">
                <span className="font-mono">02 · Goals</span>
                <ArrowRight size={13} className="text-slate-500 group-hover:text-ink transition-colors" />
              </div>
              <p className="text-sm font-semibold text-ink">Set a milestone</p>
              <p className="text-xs text-slate-400 mt-0.5">Track daily, weekly, and monthly habits together.</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(AppView.SKILLS)}
              className="text-left p-3.5 rounded-2xl bg-surface-card border border-border-subtle hover:border-border transition-colors group"
            >
              <div className="flex items-center justify-between mb-1 text-xs text-slate-500">
                <span className="font-mono">03 · Skills</span>
                <ArrowRight size={13} className="text-slate-500 group-hover:text-ink transition-colors" />
              </div>
              <p className="text-sm font-semibold text-ink">Discover your strengths</p>
              <p className="text-xs text-slate-400 mt-0.5">Turn daily notes into skills and career ideas.</p>
            </button>
          </div>
        </div>
      )}

      {/* Tight 4-Column KPI Row (lifts lower modules above the fold on desktop) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch">
        {/* KPI 1: Today's Tasks */}
        <button
          type="button"
          onClick={() => onNavigate?.(AppView.PLANNER)}
          className="text-left p-4 rounded-2xl bg-surface border border-border-subtle hover:border-border transition-colors flex flex-col justify-between h-full group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Today&apos;s Tasks</span>
            <CheckCircle2 size={15} className="text-slate-400 flex-shrink-0" />
          </div>

          {totalTasks === 0 ? (
            <div className="space-y-1.5 mt-0.5">
              <p className="text-sm font-semibold text-ink">No tasks planned</p>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                <span>Add a task</span>
                <ArrowRight size={12} />
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono tabular-nums text-ink">
                  {completedTasks}
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  / {totalTasks} {pluralize(totalTasks, 'task')} done
                </span>
              </div>
              <div className="mt-2.5">
                <div className="h-1.5 w-full bg-dark rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      taskPercent === 100 ? 'bg-emerald' : 'bg-primary'
                    }`}
                    style={{ width: `${taskPercent}%` }}
                  />
                </div>
                <div className="flex justify-between items-center mt-1.5 text-[11px] text-slate-500">
                  <span>Completion</span>
                  <span className="font-mono tabular-nums font-medium text-ink">{taskPercent}%</span>
                </div>
              </div>
            </>
          )}
        </button>

        {/* KPI 2: Today's Goals */}
        <button
          type="button"
          onClick={() => onNavigate?.(AppView.GOALS)}
          className="text-left p-4 rounded-2xl bg-surface border border-border-subtle hover:border-border transition-colors flex flex-col justify-between h-full group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Today&apos;s Goals</span>
            <Target size={15} className="text-slate-400 flex-shrink-0" />
          </div>

          {totalGoalsToday === 0 ? (
            <div className="space-y-1.5 mt-0.5">
              <p className="text-sm font-semibold text-ink">No goals set today</p>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                <span>Set a goal</span>
                <ArrowRight size={12} />
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono tabular-nums text-ink">
                  {completedGoalsToday}
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  / {totalGoalsToday} {pluralize(totalGoalsToday, 'goal')} done
                </span>
              </div>
              <div className="mt-2.5">
                <div className="h-1.5 w-full bg-dark rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      goalPercent === 100 ? 'bg-emerald' : 'bg-primary'
                    }`}
                    style={{ width: `${goalPercent}%` }}
                  />
                </div>
                <div className="flex justify-between items-center mt-1.5 text-[11px] text-slate-500">
                  <span>Progress</span>
                  <span className="font-mono tabular-nums font-medium text-ink">{goalPercent}%</span>
                </div>
              </div>
            </>
          )}
        </button>

        {/* KPI 3: Skills Saved */}
        <button
          type="button"
          onClick={() => onNavigate?.(AppView.SKILLS)}
          className="text-left p-4 rounded-2xl bg-surface border border-border-subtle hover:border-border transition-colors flex flex-col justify-between h-full group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Skills Saved</span>
            <Award size={15} className="text-slate-400 flex-shrink-0" />
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-ink">
                {skills.length}
              </span>
              <span className="text-xs text-slate-500">
                {pluralize(skills.length, 'skill')}
              </span>
            </div>
            <div className="mt-2.5 pt-2 border-t border-border-subtle/70 flex items-center justify-between text-[11px] text-slate-500">
              <span>Career insights</span>
              <span className={skills.length >= 3 ? 'text-emerald font-medium' : 'text-ink'}>
                {skills.length >= 3 ? 'Ready' : `${skillsRemaining} more to unlock`}
              </span>
            </div>
          </div>
        </button>

        {/* KPI 4: Active Days (honest streak status) */}
        <div className="p-4 rounded-2xl bg-surface border border-border-subtle flex flex-col justify-between h-full">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Active Days</span>
            <Calendar size={15} className="text-slate-400 flex-shrink-0" />
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-ink">
                {streak}
              </span>
              <span className="text-xs text-slate-500">
                {pluralize(streak, 'day')} logged
              </span>
            </div>
            <div className="mt-2.5 pt-2 border-t border-border-subtle/70 flex items-center justify-between text-[11px] text-slate-500">
              <span>{streak >= 3 ? '3+ day streak' : 'Goal: 3 days'}</span>
              <span className={streakColorClass}>{streakLabel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Equal-Height Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Today's Progress Donut Ring */}
        <div className="p-5 rounded-2xl bg-surface border border-border-subtle flex flex-col justify-between h-full">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">Today&apos;s Progress</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Combined routine tasks and daily goals.
              </p>
            </div>
            {isFullyComplete && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald/12 text-emerald text-[11px] font-medium whitespace-nowrap">
                All done
              </span>
            )}
          </div>

          <div className="py-3 flex items-center justify-center relative min-h-[184px]">
            {combinedTodayTotal === 0 ? (
              <div className="text-center py-4 space-y-2">
                <Target size={26} className="mx-auto text-slate-500" />
                <p className="text-xs text-slate-400">Nothing scheduled for today yet.</p>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(AppView.PLANNER)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-hover px-3.5 py-2 rounded-[10px] transition-colors"
                  >
                    <Plus size={13} />
                    <span>Add Task</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="w-[176px] h-[176px] relative mx-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={76}
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={donutPadding}
                      dataKey="value"
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {donutData.map(entry => (
                        <Cell key={entry.key} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-3xl font-bold font-mono tabular-nums text-ink leading-none">
                    {adherence}%
                  </span>
                  <span className="text-[11px] text-slate-400 mt-1">
                    {isFullyComplete ? 'Complete' : 'Done'}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${isFullyComplete ? 'bg-emerald' : 'bg-primary'}`}
                />
                <span>Done ({combinedTodayDone})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: trackColor }}
                />
                <span>Left ({combinedTodayRemaining})</span>
              </div>
            </div>
            <span className="text-slate-500">
              {totalTasks} {pluralize(totalTasks, 'task')} · {totalGoalsToday} {pluralize(totalGoalsToday, 'goal')}
            </span>
          </div>
        </div>

        {/* Skill Strengths Bar Chart */}
        <div className="p-5 rounded-2xl bg-surface border border-border-subtle flex flex-col justify-between h-full">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">Your Skill Strengths</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Mapped from your notes and reflections.
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              {skills.length} {pluralize(skills.length, 'skill')}
            </span>
          </div>

          <div className="py-3 flex-grow min-h-[184px] flex items-center justify-center">
            {skills.length === 0 ? (
              <div className="text-center py-4 space-y-2">
                <Zap size={26} className="mx-auto text-slate-500" />
                <p className="text-xs text-slate-400">No skills mapped yet.</p>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(AppView.SKILLS)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink bg-surface-elevated hover:bg-slate-700 px-3.5 py-2 rounded-[10px] border border-border transition-colors"
                  >
                    <span>Discover Skills</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            ) : (
              <div className="w-full h-[176px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={skillData} margin={{ top: 8, right: 10, left: 0, bottom: 12 }}>
                    <XAxis
                      dataKey="name"
                      stroke={chartAxisStroke}
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      tickLine={false}
                      axisLine={{ stroke: chartAxisStroke, opacity: 0.4 }}
                      interval="preserveStartEnd"
                      minTickGap={10}
                    />
                    <RechartsTooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: any) => [`${val}%`, 'Strength']}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                      cursor={{ fill: cursorFill, opacity: 0.55 }}
                    />
                    <Bar
                      dataKey="score"
                      fill={chartPrimary}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border-subtle flex items-center justify-between gap-2 text-xs text-slate-400">
            <span>Based on your reflections</span>
            {onNavigate ? (
              <button
                type="button"
                onClick={() => onNavigate(AppView.SKILLS)}
                className="text-ink hover:text-primary font-medium inline-flex items-center gap-1 transition-colors"
              >
                <span>Open Skills</span>
                <ArrowRight size={12} />
              </button>
            ) : (
              <span className="font-mono tabular-nums text-slate-500">0–100%</span>
            )}
          </div>
        </div>
      </div>

      {/* Connected Schedule, Goals & Shared Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Selected Day Routine & Goals Panel */}
        <div className="lg:col-span-8 p-5 rounded-2xl bg-surface border border-border-subtle space-y-4 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-ink">
                {isViewingToday
                  ? "Today's Schedule & Goals"
                  : activeDate.toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {setSelectedDate
                  ? 'Select a date on the calendar to review or check off items.'
                  : "Quick view of today's routine and goals."}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs flex-shrink-0">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(AppView.PLANNER)}
                  className="font-medium text-slate-300 hover:text-ink transition-colors whitespace-nowrap inline-flex items-center gap-1"
                >
                  <span>Routine</span>
                  <ArrowRight size={13} />
                </button>
              )}
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(AppView.GOALS)}
                  className="font-medium text-slate-300 hover:text-ink transition-colors whitespace-nowrap inline-flex items-center gap-1"
                >
                  <span>Goals</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          </div>

          {selectedDayTasks.length === 0 && selectedDayGoals.length === 0 ? (
            <div className="py-10 px-4 text-center text-sm text-slate-400 border border-dashed border-border rounded-2xl space-y-2.5">
              <p>Nothing planned for {isViewingToday ? 'today' : 'this date'} yet.</p>
              {onNavigate && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate(AppView.PLANNER)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-hover px-3.5 py-2 rounded-[10px] transition-colors"
                  >
                    <Plus size={13} />
                    <span>Add Task</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(AppView.GOALS)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-ink bg-surface-elevated hover:bg-slate-700 px-3.5 py-2 rounded-[10px] border border-border transition-colors"
                  >
                    <span>Set a goal</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {selectedDayTasks.length > 0 && (
                <div className="divide-y divide-border-subtle">
                  {selectedDayTasks.map(task => {
                    const { start, end } = splitTimeRange(task.time);
                    const titleParts = getTaskTitleParts(task.title);
                    const hasMultipleParts = titleParts.length > 1;
                    return (
                      <div
                        key={task.id}
                        className="py-2.5 flex items-start sm:items-center justify-between gap-3 hover:bg-surface-card/40 -mx-2 px-2 rounded-[10px] transition-colors"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => toggleTask(task.id)}
                            disabled={!setTasks}
                            className={`flex-shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors mt-0.5 sm:mt-0 ${
                              task.completed
                                ? 'bg-emerald border-emerald text-white'
                                : 'border-slate-600 hover:border-primary bg-surface-card'
                            }`}
                            aria-label={`Mark ${task.title} as ${task.completed ? 'incomplete' : 'complete'}`}
                          >
                            {task.completed && <Check size={12} strokeWidth={3} />}
                          </button>

                          <div className="text-[11px] font-mono tabular-nums leading-tight w-[76px] sm:w-[86px] flex-shrink-0 pt-0.5 sm:pt-0">
                            <div className="text-slate-300 font-medium whitespace-nowrap">{start}</div>
                            {end && (
                              <div className="text-slate-500 whitespace-nowrap mt-0.5">to {end}</div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            {hasMultipleParts ? (
                              <div className="flex flex-wrap gap-1.5">
                                {titleParts.map((part, idx) => (
                                  <span
                                    key={idx}
                                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                      task.completed
                                        ? 'bg-dark/40 border-border-subtle text-slate-500 line-through'
                                        : 'bg-surface-card border-border text-ink'
                                    }`}
                                  >
                                    {part}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span
                                className={`text-sm block truncate ${
                                  task.completed ? 'line-through text-slate-500' : 'text-ink font-medium'
                                }`}
                              >
                                {titleParts[0]}
                              </span>
                            )}
                            <span className="text-[11px] text-slate-500 capitalize sm:hidden">
                              {task.category}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-400 flex-shrink-0">
                          <span className="capitalize text-slate-500 hidden sm:inline">
                            {task.category}
                          </span>
                          {task.completed && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald/12 text-emerald text-[10px] font-medium">
                              Done
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedDayGoals.length > 0 && (
                <div className="pt-3.5 border-t border-border-subtle space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-ink">Active Goals</span>
                    <span className="font-mono tabular-nums">
                      {selectedDayGoals.filter(g => isGoalDoneOnDate(g, activeDateStr)).length}/
                      {selectedDayGoals.length} done
                    </span>
                  </div>
                  <div className="divide-y divide-border-subtle">
                    {selectedDayGoals.map(goal => {
                      const isDone = isGoalDoneOnDate(goal, activeDateStr);
                      return (
                        <div
                          key={goal.id}
                          className="py-2 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => toggleGoal(goal.id, activeDateStr)}
                              disabled={!setGoals}
                              className={`flex-shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                                isDone
                                  ? 'bg-emerald border-emerald text-white'
                                  : 'border-slate-600 hover:border-emerald bg-surface-card'
                              }`}
                              aria-label={`Mark goal ${goal.title} as ${isDone ? 'incomplete' : 'complete'}`}
                            >
                              {isDone && <Check size={12} strokeWidth={3} />}
                            </button>
                            <div className="min-w-0 flex-1">
                              <span
                                className={`text-sm block truncate ${
                                  isDone ? 'line-through text-slate-500' : 'text-ink'
                                }`}
                              >
                                {capitalizePhrase(goal.title)}
                              </span>
                              {goal.dailyTarget && (
                                <span className="text-[11px] text-slate-400">
                                  {goal.dailyTarget}
                                </span>
                              )}
                            </div>
                          </div>
                          {isDone && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald/12 text-emerald text-[10px] font-medium flex-shrink-0">
                              Done
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Shared Combined Calendar */}
        <div className="lg:col-span-4 min-w-0">
          {setSelectedDate && (
            <CalendarWidget
              selectedDate={activeDate}
              setSelectedDate={setSelectedDate}
              tasks={tasks}
              goals={goals}
              mode="combined"
            />
          )}
        </div>
      </div>
    </div>
  );
};
