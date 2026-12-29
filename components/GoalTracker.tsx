import React, { useState, useEffect } from 'react';
import { Target, Check, Trash2, Plus, Clock, CalendarDays, Calendar, ArrowRight } from 'lucide-react';
import { AppView, Goal, Task } from '../types';
import { CalendarWidget } from './CalendarWidget';

interface GoalTrackerProps {
  goals: Goal[];
  setGoals: (goals: Goal[]) => void;
  tasks?: Task[];
  setTasks?: (tasks: Task[]) => void;
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  onNavigate?: (view: AppView) => void;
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

function formatDuration(value?: number, unit?: 'days' | 'weeks' | 'months'): string {
  if (!value || !unit) return '';
  const singular = unit.replace(/s$/, '');
  return `${value} ${value === 1 ? singular : unit}`;
}

export const GoalTracker: React.FC<GoalTrackerProps> = ({ 
  goals, 
  setGoals, 
  tasks = [],
  setTasks,
  selectedDate,
  setSelectedDate,
  onNavigate
}) => {
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  
  // Form State
  const selectedDateStr = selectedDate.toISOString().split('T')[0];
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [durationValue, setDurationValue] = useState<number>(1);
  const [durationUnit, setDurationUnit] = useState<'days' | 'weeks' | 'months'>('weeks');
  const [dailyTarget, setDailyTarget] = useState('');
  const [startDate, setStartDate] = useState(selectedDateStr);
  const [endDate, setEndDate] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);

  // Helper to get Week String
  const getWeekStr = (date: Date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 4 - (d.getDay() || 7));
    const yearStart = new Date(d.getFullYear(), 0, 1);
    const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `${d.getFullYear()}-W${weekNo}`;
  };

  // Auto-calculate End Date
  useEffect(() => {
    if (!startDate) return;
    const d = new Date(startDate);
    if (durationUnit === 'days') d.setDate(d.getDate() + Number(durationValue));
    if (durationUnit === 'weeks') d.setDate(d.getDate() + (Number(durationValue) * 7));
    if (durationUnit === 'months') d.setMonth(d.getMonth() + Number(durationValue));
    setEndDate(d.toISOString().split('T')[0]);
  }, [startDate, durationValue, durationUnit]);

  // Update start date if selected date changes externally
  useEffect(() => {
    if (!isExpanded) {
      setStartDate(selectedDateStr);
    }
  }, [selectedDateStr, isExpanded]);

  const handleAddGoal = () => {
    if (!newGoalTitle.trim()) return;

    const newGoal: Goal = {
      id: Math.random().toString(36).substr(2, 9),
      title: newGoalTitle,
      type: activeTab,
      targetDate: startDate, 
      startDate: startDate,
      endDate: endDate,
      durationValue: durationValue,
      durationUnit: durationUnit,
      dailyTarget: dailyTarget,
      completed: false,
      completedDates: []
    };

    setGoals([...goals, newGoal]);
    
    // Reset form
    setNewGoalTitle('');
    setDailyTarget('');
    setIsExpanded(false);
  };

  const toggleGoal = (id: string) => {
    const dateStr = selectedDateStr;
    setGoals(goals.map(g => {
      if (g.id !== id) return g;

      if (g.startDate && g.endDate) {
        const completedDates = g.completedDates || [];
        const isCompletedToday = completedDates.includes(dateStr);
        
        let newCompletedDates;
        if (isCompletedToday) {
          newCompletedDates = completedDates.filter(d => d !== dateStr);
        } else {
          newCompletedDates = [...completedDates, dateStr];
        }
        return { ...g, completedDates: newCompletedDates };
      }

      return { ...g, completed: !g.completed };
    }));
  };

  const deleteGoal = (id: string) => {
    setGoals(goals.filter(g => g.id !== id));
  };

  const filterGoals = () => {
    const selectedWeekStr = getWeekStr(selectedDate);
    const selectedMonthStr = selectedDateStr.substring(0, 7);

    return goals.filter(g => {
      if (g.type !== activeTab) return false;

      if (g.startDate && g.endDate) {
        return selectedDateStr >= g.startDate && selectedDateStr <= g.endDate;
      }

      if (activeTab === 'daily') return g.targetDate === selectedDateStr;
      if (activeTab === 'weekly') return getWeekStr(new Date(g.targetDate)) === selectedWeekStr;
      if (activeTab === 'monthly') return g.targetDate.startsWith(selectedMonthStr);
      
      return false;
    });
  };

  const currentGoals = filterGoals();
  
  const calculateProgress = () => {
    if (currentGoals.length === 0) return 0;
    const completedCount = currentGoals.filter(g => {
      if (g.startDate && g.endDate) {
        return g.completedDates?.includes(selectedDateStr);
      }
      return g.completed;
    }).length;
    return (completedCount / currentGoals.length) * 100;
  };

  const toggleRoutineTask = (id: string) => {
    if (!setTasks) return;
    setTasks(tasks.map(t => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  // Connected Daily Routine tasks for the selected date
  const routineTasksForDate = [...tasks.filter(t => t.date === selectedDateStr && t.isRoutine)].sort(
    (a, b) => parseStartMinutes(a.time) - parseStartMinutes(b.time)
  );
  const completedRoutineCount = routineTasksForDate.filter(t => t.completed).length;

  const completedGoalsCount = currentGoals.filter(g =>
    (g.startDate && g.endDate) ? g.completedDates?.includes(selectedDateStr) : g.completed
  ).length;

  const combinedTotal = currentGoals.length + routineTasksForDate.length;
  const combinedCompleted = completedGoalsCount + completedRoutineCount;
  const combinedProgress = combinedTotal > 0 ? (combinedCompleted / combinedTotal) * 100 : 0;

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Left Column: Connected Calendar & Combined Day Stats */}
      <div className="lg:w-80 flex-shrink-0 space-y-4">
        <CalendarWidget 
          selectedDate={selectedDate} 
          setSelectedDate={setSelectedDate} 
          tasks={tasks}
          goals={goals}
          mode="combined"
        />
        
        <div className="bg-surface p-5 rounded-2xl border border-border-subtle space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[10px] bg-surface-elevated border border-border text-slate-400 flex items-center justify-center">
              <Target size={16} />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-ink">Day Progress</h4>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>

          {combinedTotal === 0 ? (
            <p className="text-xs text-slate-400 pt-1">
              No goals or routine tasks set for this date yet.
            </p>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold font-mono tabular-nums text-ink">
                  {Math.round(combinedProgress)}%
                </span>
                <span className="text-xs text-slate-400">
                  {combinedCompleted} of {combinedTotal} done
                </span>
              </div>

              <div className="bg-dark rounded-full h-2 overflow-hidden border border-border-subtle">
                <div 
                  className={`h-full transition-all duration-500 ease-out rounded-full ${
                    combinedProgress === 100 ? 'bg-emerald' : 'bg-primary'
                  }`}
                  style={{ width: `${combinedProgress}%` }}
                />
              </div>
            </>
          )}

          <div className="pt-2 border-t border-border-subtle flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
            <span className="capitalize">
              {currentGoals.length === 0
                ? `No ${activeTab} goals`
                : `${activeTab}: ${completedGoalsCount}/${currentGoals.length}`}
            </span>
            <span>
              {routineTasksForDate.length === 0
                ? 'No routine tasks'
                : `Routine: ${completedRoutineCount}/${routineTasksForDate.length}`}
            </span>
          </div>
        </div>
      </div>

      {/* Main Column: Goal Management */}
      <div className="flex-grow space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink">Strategic Goals</h2>
            <p className="text-xs text-slate-400 mt-0.5">Track multi-horizon commitments across daily, weekly, and monthly scopes.</p>
          </div>

          {/* Horizon Segmented Controls */}
          <div className="flex p-1 bg-surface border border-border-subtle rounded-lg self-start sm:self-auto max-w-full overflow-x-auto whitespace-nowrap">
            {(['daily', 'weekly', 'monthly'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-1.5 text-xs font-medium capitalize rounded-md transition-colors ${
                  activeTab === tab 
                    ? 'bg-primary text-white font-semibold shadow-sm' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Add Goal Form */}
        <div className="bg-surface rounded-xl border border-border-subtle overflow-hidden">
          <div className="p-3.5 flex flex-col sm:flex-row gap-2.5">
            <input 
              className="flex-grow bg-dark border border-border rounded-lg px-3.5 py-2.5 text-sm text-ink placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              placeholder={`${activeTab === 'daily' ? 'Daily' : activeTab === 'weekly' ? 'Weekly' : 'Monthly'} goal title`}
              value={newGoalTitle}
              onChange={(e) => setNewGoalTitle(e.target.value)}
              onFocus={() => setIsExpanded(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newGoalTitle.trim()) {
                  handleAddGoal();
                }
              }}
            />
            <button 
              onClick={handleAddGoal}
              className="bg-primary hover:bg-primary-hover text-white px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm"
            >
              <Plus size={16} /> 
              <span>Add Goal</span>
            </button>
          </div>
          
          {isExpanded && (
            <div className="px-4 pb-4 pt-1 grid grid-cols-1 md:grid-cols-2 gap-3.5 border-t border-border-subtle bg-dark/20">
              <div>
                <label className="text-[11px] font-medium text-slate-400 mb-1 block">Duration</label>
                <div className="flex gap-2">
                  <input 
                    type="number" 
                    min="1"
                    className="w-20 bg-dark border border-border rounded-lg p-2 text-xs font-mono text-ink outline-none focus:border-primary"
                    value={durationValue}
                    onChange={(e) => setDurationValue(Number(e.target.value))}
                  />
                  <select 
                    className="flex-grow bg-dark border border-border rounded-lg p-2 text-xs text-ink outline-none focus:border-primary"
                    value={durationUnit}
                    onChange={(e) => setDurationUnit(e.target.value as any)}
                  >
                    <option value="days">Days</option>
                    <option value="weeks">Weeks</option>
                    <option value="months">Months</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-400 mb-1 block">Daily Target Metric (Optional)</label>
                <input 
                  className="w-full bg-dark border border-border rounded-lg p-2 text-xs text-ink outline-none placeholder-slate-600 focus:border-primary"
                  placeholder="e.g., 30 min, 10 pages"
                  value={dailyTarget}
                  onChange={(e) => setDailyTarget(e.target.value)}
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-400 mb-1 block">Start Date</label>
                <div className="relative">
                  <CalendarDays className="absolute left-2.5 top-2.5 text-slate-500" size={14} />
                  <input 
                    type="date"
                    className="w-full bg-dark border border-border rounded-lg p-2 pl-8 text-xs font-mono text-ink outline-none focus:border-primary"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-400 mb-1 block">Target End Date</label>
                <div className="relative">
                  <CalendarDays className="absolute left-2.5 top-2.5 text-slate-500" size={14} />
                  <input 
                    type="date"
                    className="w-full bg-dark/60 border border-border rounded-lg p-2 pl-8 text-xs font-mono text-slate-400 outline-none cursor-not-allowed"
                    value={endDate}
                    readOnly
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Goals List */}
        <div className="space-y-2.5">
          {currentGoals.length === 0 ? (
            <div className="text-center py-12 text-slate-500 bg-surface/30 rounded-xl border border-dashed border-border">
              <Target className="mx-auto mb-2 text-slate-600" size={28} />
              <p className="text-sm font-medium text-slate-400">No {activeTab} milestones active for this date.</p>
              <p className="text-xs text-slate-600 mt-0.5">Define targets above to begin tracking multi-day momentum.</p>
            </div>
          ) : (
            currentGoals.map(goal => {
              const isCompleted = goal.startDate && goal.endDate 
                ? goal.completedDates?.includes(selectedDateStr)
                : goal.completed;

              return (
                <div 
                  key={goal.id}
                  className={`flex items-start sm:items-center justify-between gap-4 p-4 rounded-xl border transition-all duration-150 group ${
                    isCompleted 
                      ? 'bg-dark/40 border-border-subtle opacity-65' 
                      : 'bg-surface border-border hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <button 
                      onClick={() => toggleGoal(goal.id)}
                      className={`flex-shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors mt-0.5 sm:mt-0 ${
                        isCompleted 
                          ? 'bg-primary border-primary text-white' 
                          : 'border-slate-600 hover:border-primary bg-surface-card'
                      }`}
                      aria-label={`Toggle ${goal.title}`}
                    >
                      {isCompleted && <Check size={12} strokeWidth={3} />}
                    </button>
                    
                    <div className="min-w-0 flex-1">
                      <span className={`text-sm font-medium tracking-tight block ${
                        isCompleted ? 'line-through text-slate-500' : 'text-ink'
                      }`}>
                        {goal.title}
                      </span>
                      
                      {/* Metadata row adhering to Zero-Pill rule */}
                      {(goal.dailyTarget || (goal.startDate && goal.endDate)) && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-slate-500">
                          {goal.dailyTarget && (
                            <span className="text-primary-light font-medium flex items-center gap-1">
                              <Target size={12} />
                              <span>{goal.dailyTarget}</span>
                            </span>
                          )}
                          {goal.dailyTarget && goal.startDate && (
                            <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
                          )}
                          {goal.startDate && goal.endDate && (
                            <span className="flex items-center gap-1 font-mono text-[11px]">
                              <Clock size={11} /> 
                              <span>
                                {formatDuration(goal.durationValue, goal.durationUnit)} ({goal.startDate} → {goal.endDate})
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <button 
                    onClick={() => deleteGoal(goal.id)}
                    className="text-slate-500 hover:text-rose p-1.5 rounded-md hover:bg-rose/10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity flex-shrink-0"
                    title="Delete goal"
                    aria-label={`Delete ${goal.title}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Connected Daily Routine Tasks for the Selected Date */}
        <div className="pt-4 border-t border-border-subtle space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-primary-light" />
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Daily Routine · {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Synced directly with your Daily Routine schedule ({completedRoutineCount}/{routineTasksForDate.length} done).
                </p>
              </div>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate(AppView.PLANNER)}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-light hover:text-ink transition-colors whitespace-nowrap"
              >
                <span>Edit Routine</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          {routineTasksForDate.length === 0 ? (
            <div className="p-5 rounded-xl border border-dashed border-border bg-surface/20 text-center space-y-1.5">
              <p className="text-xs text-slate-400">No daily routine tasks scheduled for this date yet.</p>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(AppView.PLANNER)}
                  className="text-xs font-semibold text-primary-light hover:underline"
                >
                  Open Daily Routine to add tasks →
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {routineTasksForDate.map(task => {
                const { start, end } = splitTimeRange(task.time);
                return (
                  <div
                    key={task.id}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-all duration-150 ${
                      task.completed
                        ? 'bg-dark/40 border-border-subtle opacity-65'
                        : 'bg-surface border-border-subtle hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleRoutineTask(task.id)}
                        disabled={!setTasks}
                        className={`flex-shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                          task.completed
                            ? 'bg-emerald border-emerald text-white'
                            : 'border-slate-600 hover:border-primary bg-surface-card'
                        }`}
                        aria-label={`Mark ${task.title} as ${task.completed ? 'incomplete' : 'complete'}`}
                      >
                        {task.completed && <Check size={12} strokeWidth={3} />}
                      </button>

                      <div className="flex-shrink-0 w-[76px] font-mono tabular-nums leading-tight text-[11px]">
                        <div className="text-slate-300 font-medium whitespace-nowrap">{start}</div>
                        {end && <div className="text-slate-500 whitespace-nowrap">to {end}</div>}
                      </div>

                      <div className="min-w-0 flex-1">
                        {(() => {
                          const parts = getTaskTitleParts(task.title);
                          if (parts.length > 1) {
                            return (
                              <div className="flex flex-wrap gap-1.5">
                                {parts.map((part, idx) => (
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
                            );
                          }
                          return (
                            <span className={`text-sm font-medium block truncate ${
                              task.completed ? 'line-through text-slate-500' : 'text-ink'
                            }`}>
                              {parts[0]}
                            </span>
                          );
                        })()}
                        <span className="text-[11px] capitalize text-slate-500">{task.category}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
