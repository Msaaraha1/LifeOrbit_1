import React, { useState } from 'react';
import {
  Check,
  Trash2,
  Sparkles,
  Clock,
  ChevronLeft,
  ChevronRight,
  Info,
  Calendar as CalendarIcon,
  Plus,
  Copy,
  AlertTriangle,
  ArrowRight,
  Target
} from 'lucide-react';
import { AppView, Goal, Task, UserProfile } from '../types';
import { generateDailySchedule } from '../services/geminiService';

interface DailyPlannerProps {
  tasks: Task[];
  setTasks: (tasks: Task[]) => void;
  goals?: Goal[];
  setGoals?: (goals: Goal[]) => void;
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  userProfile: UserProfile;
  onNavigate?: (view: AppView) => void;
}

type Period = 'AM' | 'PM';

interface Time12 {
  hour: number; // 1..12
  minute: number; // 0..59
  period: Period;
}

const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES_STEP = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function toMinutes(t: Time12): number {
  let h24 = t.hour % 12;
  if (t.period === 'PM') h24 += 12;
  return h24 * 60 + t.minute;
}

function fromMinutes(totalMinutes: number): Time12 {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const rawMin = clamped % 60;
  // Round to nearest 5-min option for the dropdown
  const minute = Math.round(rawMin / 5) * 5;
  if (minute === 60) {
    return fromMinutes(clamped + (60 - rawMin));
  }
  const period: Period = h24 >= 12 ? 'PM' : 'AM';
  const hour = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour, minute, period };
}

function formatMinutes(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const period: Period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function parseSingleTime(raw: string): number | null {
  const s = raw.trim().toUpperCase();
  const match12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = parseInt(match12[2], 10);
    const p = match12[3] as Period;
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    h = h % 12;
    if (p === 'PM') h += 12;
    return h * 60 + m;
  }
  const match24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = parseInt(match24[1], 10);
    const m = parseInt(match24[2], 10);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  }
  return null;
}

function splitTimeRange(timeStr: string): { start: string; end: string | null } {
  const parts = timeStr.split(/\s*[-–—]\s*/);
  if (parts.length >= 2) {
    return { start: parts[0].trim(), end: parts[1].trim() };
  }
  return { start: timeStr.trim(), end: null };
}

function parseTaskInterval(timeStr: string): { start: number; end: number } | null {
  const { start, end } = splitTimeRange(timeStr);
  const startMin = parseSingleTime(start);
  if (startMin === null) return null;
  const endMin = end ? parseSingleTime(end) : null;
  if (endMin !== null && endMin > startMin) {
    return { start: startMin, end: endMin };
  }
  return { start: startMin, end: Math.min(startMin + 60, 1440) };
}

function sortTasksByTime(list: Task[]): Task[] {
  return [...list].sort((a, b) => {
    const ia = parseTaskInterval(a.time);
    const ib = parseTaskInterval(b.time);
    const sa = ia ? ia.start : Number.MAX_SAFE_INTEGER;
    const sb = ib ? ib.start : Number.MAX_SAFE_INTEGER;
    return sa - sb;
  });
}

function findNextOpenSlot(dayTasks: Task[], durationMin: number, preferredStart: number): { start: number; end: number } {
  const intervals = dayTasks
    .map(t => parseTaskInterval(t.time))
    .filter((i): i is { start: number; end: number } => i !== null)
    .sort((a, b) => a.start - b.start);

  let candidate = Math.max(0, Math.min(preferredStart, 1440 - durationMin));

  // Search from preferredStart forward for the first gap that fits
  for (const iv of intervals) {
    if (candidate + durationMin <= iv.start) {
      return { start: candidate, end: candidate + durationMin };
    }
    if (candidate < iv.end && candidate + durationMin > iv.start) {
      candidate = iv.end;
    }
  }

  if (candidate + durationMin <= 1440) {
    return { start: candidate, end: candidate + durationMin };
  }

  // Fallback: scan from 6:00 AM
  candidate = 6 * 60;
  for (const iv of intervals) {
    if (candidate + durationMin <= iv.start) {
      return { start: candidate, end: candidate + durationMin };
    }
    if (candidate < iv.end && candidate + durationMin > iv.start) {
      candidate = iv.end;
    }
  }

  const end = Math.min(candidate + durationMin, 1435);
  return { start: Math.max(0, end - durationMin), end };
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

export const DailyPlanner: React.FC<DailyPlannerProps> = ({
  tasks,
  setTasks,
  goals = [],
  setGoals,
  selectedDate,
  setSelectedDate,
  userProfile,
  onNavigate
}) => {
  const [loading, setLoading] = useState(false);

  // AI schedule generator form
  const [genGoals, setGenGoals] = useState('');
  const [showGenerator, setShowGenerator] = useState(false);

  // Manual custom task form (1-12 AM/PM)
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [startTime12, setStartTime12] = useState<Time12>({ hour: 9, minute: 0, period: 'AM' });
  const [endTime12, setEndTime12] = useState<Time12>({ hour: 10, minute: 0, period: 'AM' });
  const [newCategory, setNewCategory] = useState<Task['category']>('work');
  const [newNotes, setNewNotes] = useState('');
  const [timeError, setTimeError] = useState<string | null>(null);
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null);

  // Quick feedback when repeating routine for the week
  const [appliedNotice, setAppliedNotice] = useState(false);

  const selectedDateStr = selectedDate.toISOString().split('T')[0];

  // Filter and sort Routine items on Selected Date chronologically
  const routineTasks = sortTasksByTime(tasks.filter(t => t.date === selectedDateStr && t.isRoutine));

  // Calculate stats for selected date
  const totalForDay = routineTasks.length;
  const completedCount = routineTasks.filter(t => t.completed).length;
  const progress = totalForDay > 0 ? (completedCount / totalForDay) * 100 : 0;

  const isToday = selectedDate.toDateString() === new Date().toDateString();

  // Live overlap check for the Add Task form
  const newStartMin = toMinutes(startTime12);
  const newEndMin = toMinutes(endTime12);
  const hasInvalidRange = newEndMin <= newStartMin;
  const overlappingTasks = hasInvalidRange
    ? []
    : routineTasks.filter(t => {
        const iv = parseTaskInterval(t.time);
        if (!iv) return false;
        return newStartMin < iv.end && newEndMin > iv.start;
      });

  const flashScheduleNotice = (msg: string) => {
    setScheduleNotice(msg);
    setTimeout(() => setScheduleNotice(null), 4000);
  };

  const openAddTaskForm = () => {
    const nextState = !showAddForm;
    setShowAddForm(nextState);
    setShowGenerator(false);
    setTimeError(null);
    if (nextState) {
      // Pre-fill next free slot after 9:00 AM if tasks already exist
      const slot = findNextOpenSlot(routineTasks, 60, 9 * 60);
      setStartTime12(fromMinutes(slot.start));
      setEndTime12(fromMinutes(slot.end));
    }
  };

  const handleGenerate = async () => {
    if (!genGoals.trim()) return;
    setLoading(true);
    try {
      const newTasks = await generateDailySchedule(userProfile, genGoals);

      const datedTasks = sortTasksByTime(
        newTasks.map(t => ({
          ...t,
          date: selectedDateStr,
          isRoutine: true
        }))
      );

      const otherTasks = tasks.filter(t => !(t.date === selectedDateStr && t.isRoutine));

      setTasks([...otherTasks, ...datedTasks]);
      setShowGenerator(false);
      setGenGoals('');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAutoFitTime = () => {
    const duration = Math.max(15, hasInvalidRange ? 60 : newEndMin - newStartMin);
    const slot = findNextOpenSlot(routineTasks, duration, Math.max(0, newStartMin));
    setStartTime12(fromMinutes(slot.start));
    setEndTime12(fromMinutes(slot.end));
    setTimeError(null);
    flashScheduleNotice(`Moved to next open slot: ${formatMinutes(slot.start)} - ${formatMinutes(slot.end)}`);
  };

  const commitNewTask = (mode: 'keep' | 'shift') => {
    if (!newTitle.trim()) return;
    if (hasInvalidRange) {
      setTimeError('End time must be after start time.');
      return;
    }
    setTimeError(null);

    const newTask: Task = {
      id: Math.random().toString(36).substring(2, 11),
      title: newTitle.trim(),
      time: `${formatMinutes(newStartMin)} - ${formatMinutes(newEndMin)}`,
      category: newCategory,
      notes: newNotes.trim() || undefined,
      completed: false,
      date: selectedDateStr,
      isRoutine: true
    };

    const otherDaysOrTodos = tasks.filter(t => !(t.date === selectedDateStr && t.isRoutine));

    if (mode === 'shift' && overlappingTasks.length > 0) {
      // Push overlapping and subsequent tasks forward cleanly while preserving each task's duration
      let cursor = newEndMin;
      let shiftedCount = 0;
      const adjustedExisting = routineTasks.map(t => {
        const iv = parseTaskInterval(t.time);
        if (!iv) return t;
        // Tasks strictly before the new task stay where they are
        if (iv.end <= newStartMin) {
          return t;
        }
        // Tasks overlapping or after the new task get pushed if they collide with cursor
        if (iv.start < cursor) {
          const duration = Math.max(15, iv.end - iv.start);
          const shiftedStart = Math.min(1420, cursor);
          const shiftedEnd = Math.min(1435, shiftedStart + duration);
          cursor = shiftedEnd;
          shiftedCount += 1;
          return {
            ...t,
            time: `${formatMinutes(shiftedStart)} - ${formatMinutes(shiftedEnd)}`
          };
        }
        cursor = Math.max(cursor, iv.end);
        return t;
      });

      const merged = sortTasksByTime([...adjustedExisting, newTask]);
      setTasks([...otherDaysOrTodos, ...merged]);
      flashScheduleNotice(
        `Added "${newTask.title}" and shifted ${shiftedCount} ${shiftedCount === 1 ? 'task' : 'tasks'} later to avoid overlap.`
      );
    } else {
      const merged = sortTasksByTime([...routineTasks, newTask]);
      setTasks([...otherDaysOrTodos, ...merged]);
      if (overlappingTasks.length > 0) {
        flashScheduleNotice(`Added "${newTask.title}" with an overlapping time.`);
      }
    }

    setNewTitle('');
    setNewNotes('');
    setShowAddForm(false);
  };

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    if (hasInvalidRange) {
      setTimeError('End time must be after start time.');
      return;
    }
    if (overlappingTasks.length > 0) {
      // Prompt user inside the inline overlap banner to choose Auto-fit, Shift, or Add anyway
      setTimeError('This time overlaps with an existing task. Choose an option above to fix it or add anyway.');
      return;
    }
    commitNewTask('keep');
  };

  const handleRepeatForWeek = () => {
    if (routineTasks.length === 0) return;

    const targetDates: string[] = [];
    for (let i = 1; i <= 6; i++) {
      const d = new Date(selectedDate);
      d.setDate(selectedDate.getDate() + i);
      targetDates.push(d.toISOString().split('T')[0]);
    }

    const targetSet = new Set(targetDates);
    const preserved = tasks.filter(t => !(t.isRoutine && targetSet.has(t.date)));

    const clones: Task[] = [];
    for (const dateStr of targetDates) {
      for (const task of routineTasks) {
        clones.push({
          ...task,
          id: Math.random().toString(36).substring(2, 11),
          date: dateStr,
          completed: false
        });
      }
    }

    setTasks([...preserved, ...clones]);
    setAppliedNotice(true);
    setTimeout(() => setAppliedNotice(false), 3000);
  };

  const toggleTask = (id: string) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const deleteTask = (id: string) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const changeDate = (days: number) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(selectedDate.getDate() + days);
    setSelectedDate(newDate);
  };

  const setDateToToday = () => {
    setSelectedDate(new Date());
  };

  const presetGoals = [
    "Finish Java basics, edit resume, 30 min walk",
    "Team meeting, finish project slides, read a book",
    "Study for exam, grocery shopping, clean room"
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Date Navigation Toolbar */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-border-subtle">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-ink">
              Daily Routine
            </h2>
            {isToday ? (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-surface-elevated text-slate-300 border border-border-subtle font-medium">
                Today
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Simple time blocks with clear start and end times so you can follow your day easily.
          </p>
        </div>

        {/* Date Selector & Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Date Segmented Control */}
          <div className="flex items-center justify-between bg-surface border border-border-subtle rounded-[10px] p-1 flex-1 sm:flex-initial">
            <button
              onClick={() => changeDate(-1)}
              className="p-1.5 hover:bg-surface-elevated rounded-[10px] text-slate-400 hover:text-ink transition-colors"
              title="Previous Day"
              aria-label="Previous Day"
            >
              <ChevronLeft size={16} />
            </button>

            <button
              onClick={setDateToToday}
              className="px-3 py-1 text-xs font-mono tabular-nums font-medium text-slate-200 hover:text-ink hover:bg-surface-elevated rounded-[10px] transition-colors whitespace-nowrap"
              title="Jump to Today"
            >
              {selectedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </button>

            <button
              onClick={() => changeDate(1)}
              className="p-1.5 hover:bg-surface-elevated rounded-[10px] text-slate-400 hover:text-ink transition-colors"
              title="Next Day"
              aria-label="Next Day"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            onClick={openAddTaskForm}
            className="flex items-center gap-1.5 bg-surface-elevated hover:bg-slate-700 text-ink border border-border px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Plus size={14} />
            <span>Add Task</span>
          </button>

          <button
            onClick={() => {
              setShowGenerator(!showGenerator);
              setShowAddForm(false);
            }}
            className="flex items-center gap-2 bg-primary hover:bg-primary-hover text-white px-4 py-2 rounded-[10px] text-xs font-semibold tracking-wide transition-colors shadow-sm whitespace-nowrap"
          >
            <Sparkles size={14} />
            <span>{routineTasks.length === 0 ? "Build Schedule" : "Rebuild Day"}</span>
          </button>
        </div>
      </div>

      {/* Routine Progress Ribbon */}
      <div className="p-4 rounded-2xl bg-surface border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[10px] bg-surface-elevated border border-border flex items-center justify-center text-slate-400">
            <Clock size={16} />
          </div>
          <div>
            <div className="text-xs font-medium text-ink">
              {isToday ? "Today's Progress" : 'Day Progress'}
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {totalForDay === 0
                ? 'No tasks scheduled yet'
                : `${completedCount} of ${totalForDay} ${totalForDay === 1 ? 'task' : 'tasks'} done`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {totalForDay > 0 && (
            <div className="flex items-center gap-3 min-w-[180px] flex-1 sm:flex-initial">
              <div className="flex-1 bg-dark rounded-full h-2 overflow-hidden border border-border-subtle">
                <div
                  className={`h-full transition-all duration-500 ease-out rounded-full ${
                    progress === 100 ? 'bg-emerald' : 'bg-primary'
                  }`}
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-ink w-10 text-right">
                {Math.round(progress)}%
              </span>
            </div>
          )}

          {routineTasks.length > 0 && (
            <button
              type="button"
              onClick={handleRepeatForWeek}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-surface-elevated hover:bg-slate-700 text-slate-200 border border-border-subtle text-xs font-medium transition-colors whitespace-nowrap"
              title="Copy this routine to the next 6 days"
            >
              {appliedNotice ? (
                <>
                  <Check size={13} className="text-emerald" />
                  <span className="text-emerald">Applied to next 6 days</span>
                </>
              ) : (
                <>
                  <Copy size={13} className="text-slate-400" />
                  <span>Repeat for week</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Brief inline confirmation after auto-shift or auto-fit */}
      {scheduleNotice && (
        <div className="p-3 rounded-xl bg-emerald/10 border border-emerald/25 text-emerald text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Check size={14} className="flex-shrink-0" />
            <span>{scheduleNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setScheduleNotice(null)}
            className="text-emerald/80 hover:text-emerald text-[11px] font-medium px-2 py-0.5 rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Add Custom Task Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustomTask}
          className="p-5 sm:p-6 rounded-xl bg-surface border border-border shadow-lg dark:shadow-xl dark:shadow-black/30 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-ink">Add a Task to Your Routine</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Uses 1–12 AM/PM clock and warns you if times overlap.</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Task Name</label>
              <input
                className="w-full bg-dark border border-border rounded-lg px-3.5 py-2.5 text-sm text-ink placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                placeholder="e.g., Morning walk, lunch"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />
            </div>

            {/* Start Time (1-12 AM/PM) */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Start Time (1–12)</label>
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  aria-label="Start hour"
                  className="bg-dark border border-border rounded-lg px-2 py-2.5 text-sm font-mono text-ink focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  value={startTime12.hour}
                  onChange={(e) => {
                    const nextStart = { ...startTime12, hour: parseInt(e.target.value, 10) };
                    setStartTime12(nextStart);
                    setTimeError(null);
                  }}
                >
                  {HOURS_12.map(h => (
                    <option key={h} value={h}>{String(h).padStart(2, '0')}</option>
                  ))}
                </select>
                <select
                  aria-label="Start minute"
                  className="bg-dark border border-border rounded-lg px-2 py-2.5 text-sm font-mono text-ink focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  value={startTime12.minute}
                  onChange={(e) => {
                    setStartTime12({ ...startTime12, minute: parseInt(e.target.value, 10) });
                    setTimeError(null);
                  }}
                >
                  {MINUTES_STEP.map(m => (
                    <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
                  ))}
                </select>
                <select
                  aria-label="Start AM or PM"
                  className="bg-dark border border-border rounded-lg px-2 py-2.5 text-sm font-mono font-semibold text-ink focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  value={startTime12.period}
                  onChange={(e) => {
                    setStartTime12({ ...startTime12, period: e.target.value as Period });
                    setTimeError(null);
                  }}
                >
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>

            {/* End Time (1-12 AM/PM) */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">End Time (1–12)</label>
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  aria-label="End hour"
                  className="bg-dark border border-border rounded-lg px-2 py-2.5 text-sm font-mono text-ink focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  value={endTime12.hour}
                  onChange={(e) => {
                    setEndTime12({ ...endTime12, hour: parseInt(e.target.value, 10) });
                    setTimeError(null);
                  }}
                >
                  {HOURS_12.map(h => (
                    <option key={h} value={h}>{String(h).padStart(2, '0')}</option>
                  ))}
                </select>
                <select
                  aria-label="End minute"
                  className="bg-dark border border-border rounded-lg px-2 py-2.5 text-sm font-mono text-ink focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  value={endTime12.minute}
                  onChange={(e) => {
                    setEndTime12({ ...endTime12, minute: parseInt(e.target.value, 10) });
                    setTimeError(null);
                  }}
                >
                  {MINUTES_STEP.map(m => (
                    <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
                  ))}
                </select>
                <select
                  aria-label="End AM or PM"
                  className="bg-dark border border-border rounded-lg px-2 py-2.5 text-sm font-mono font-semibold text-ink focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  value={endTime12.period}
                  onChange={(e) => {
                    setEndTime12({ ...endTime12, period: e.target.value as Period });
                    setTimeError(null);
                  }}
                >
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
              <select
                className="w-full bg-dark border border-border rounded-lg px-3 py-2.5 text-sm text-ink focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as Task['category'])}
              >
                <option value="work">Work</option>
                <option value="learning">Learning</option>
                <option value="health">Health & Rest</option>
                <option value="personal">Personal</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Short Note (Optional)</label>
              <input
                className="w-full bg-dark border border-border rounded-lg px-3 py-2.5 text-sm text-ink placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                placeholder="Add a short note..."
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Invalid time range error */}
          {hasInvalidRange && (
            <div className="p-3 rounded-xl bg-rose/10 border border-rose/25 text-rose text-xs flex items-center gap-2">
              <AlertTriangle size={14} className="flex-shrink-0" />
              <span>End time ({formatMinutes(newEndMin)}) must be after start time ({formatMinutes(newStartMin)}).</span>
            </div>
          )}

          {/* Live Time Overlap Alert with Auto-manage Options */}
          {!hasInvalidRange && overlappingTasks.length > 0 && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-amber/10 border border-amber/30 space-y-2.5"
            >
              <div className="flex items-start gap-2.5 text-xs">
                <AlertTriangle size={15} className="text-amber flex-shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-ink">
                    Time overlap detected ({formatMinutes(newStartMin)} – {formatMinutes(newEndMin)})
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    This overlaps with{' '}
                    <span className="font-semibold text-ink">
                      {overlappingTasks.map(t => `${t.title} (${t.time})`).join(', ')}
                    </span>
                    . Pick how you want to handle it:
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <button
                  type="button"
                  onClick={handleAutoFitTime}
                  className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold transition-colors"
                >
                  Auto-fit free slot
                </button>
                <button
                  type="button"
                  onClick={() => commitNewTask('shift')}
                  disabled={!newTitle.trim()}
                  className="px-3 py-1.5 rounded-lg bg-surface-elevated hover:bg-slate-700 disabled:opacity-50 text-ink border border-border text-xs font-semibold transition-colors"
                  title="Enter a task name first"
                >
                  Add &amp; shift later tasks
                </button>
                <button
                  type="button"
                  onClick={() => commitNewTask('keep')}
                  disabled={!newTitle.trim()}
                  className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-ink hover:bg-surface-elevated disabled:opacity-50 text-xs font-medium transition-colors"
                >
                  Add anyway
                </button>
              </div>
            </div>
          )}

          {timeError && !hasInvalidRange && (
            <p className="text-xs text-amber">{timeError}</p>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={hasInvalidRange}
              className="flex-1 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white py-2.5 rounded-lg text-xs font-semibold transition-colors shadow-sm"
            >
              Add to Routine
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setTimeError(null);
              }}
              className="px-4 py-2.5 rounded-lg text-xs font-medium text-slate-400 hover:text-ink bg-surface-elevated hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* AI Schedule Generator Drawer */}
      {showGenerator && (
        <div className="p-5 sm:p-6 rounded-xl bg-surface border border-primary/30 shadow-lg dark:shadow-xl dark:shadow-black/40 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-primary-light" />
              <h3 className="text-base font-semibold text-ink">Plan Your Day</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              List your tasks separated by commas — each gets its own start &amp; end time
            </label>
            <input
              className="w-full bg-dark border border-border rounded-lg p-3 text-sm text-ink placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              placeholder="Wake up, workout, lunch"
              value={genGoals}
              onChange={(e) => setGenGoals(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && genGoals.trim() && !loading) {
                  handleGenerate();
                }
              }}
            />
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="text-[11px] text-slate-500">Try an example:</span>
              {presetGoals.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setGenGoals(preset)}
                  className="text-[11px] text-slate-400 hover:text-slate-200 bg-surface-elevated/70 hover:bg-surface-elevated px-2 py-0.5 rounded border border-border-subtle transition-colors max-w-full truncate"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <button
              onClick={handleGenerate}
              disabled={loading || !genGoals.trim()}
              className="flex-1 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Building your schedule...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Create My Schedule</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowGenerator(false)}
              className="px-4 py-2.5 rounded-lg text-xs font-medium text-slate-400 hover:text-ink bg-surface-elevated hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-2 border-t border-border-subtle text-center">
            <Info size={12} className="flex-shrink-0" />
            <span>Every task is placed in its own time slot with short breaks, lunch &amp; rest included.</span>
          </div>
        </div>
      )}

      {/* Timeline Task List */}
      <div className="space-y-2.5">
        {routineTasks.length === 0 && !showGenerator && !showAddForm && (
          <div className="text-center py-12 px-4 border border-dashed border-border rounded-xl bg-surface/30 space-y-5">
            <div>
              <div className="w-12 h-12 rounded-xl bg-surface-elevated border border-border flex items-center justify-center text-slate-500 mx-auto mb-3">
                <CalendarIcon size={20} />
              </div>
              <h3 className="text-base font-semibold text-slate-200">No tasks planned for this day</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                Follow these 3 simple steps to set up a daily routine anyone can stick to:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-2xl mx-auto text-left">
              <div className="p-3 rounded-xl bg-surface border border-border-subtle">
                <span className="text-[10px] font-mono text-primary-light font-semibold uppercase">Step 1</span>
                <p className="text-xs font-semibold text-ink mt-0.5">List your tasks</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Separate tasks with commas—each gets its own time block.</p>
              </div>
              <div className="p-3 rounded-xl bg-surface border border-border-subtle">
                <span className="text-[10px] font-mono text-primary-light font-semibold uppercase">Step 2</span>
                <p className="text-xs font-semibold text-ink mt-0.5">Adjust or add more</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Pick 1–12 AM/PM times; overlap alerts keep you organized.</p>
              </div>
              <div className="p-3 rounded-xl bg-surface border border-border-subtle">
                <span className="text-[10px] font-mono text-primary-light font-semibold uppercase">Step 3</span>
                <p className="text-xs font-semibold text-ink mt-0.5">Repeat for week</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Copy your routine to the next 6 days in one click.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={() => setShowGenerator(true)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-primary-light hover:text-ink bg-primary/10 hover:bg-primary/20 px-4 py-2 rounded-lg border border-primary/20 transition-colors"
              >
                <Sparkles size={14} />
                <span>Build Schedule</span>
                <ArrowRight size={13} />
              </button>
              <button
                onClick={openAddTaskForm}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-ink bg-surface-elevated hover:bg-slate-700 px-3.5 py-2 rounded-lg border border-border transition-colors"
              >
                <Plus size={14} />
                <span>Add Task Manually</span>
              </button>
            </div>
          </div>
        )}

        {routineTasks.map((task) => {
          const { start, end } = splitTimeRange(task.time);
          return (
            <div
              key={task.id}
              className={`flex items-start sm:items-center justify-between gap-3 sm:gap-4 p-4 rounded-xl border transition-all duration-150 group ${
                task.completed
                  ? 'bg-dark/40 border-border-subtle opacity-65'
                  : 'bg-surface border-border hover:border-slate-700'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
                {/* Clear Start & End Time Block */}
                <div className="flex-shrink-0 w-[82px] sm:w-[92px] font-mono tabular-nums leading-tight pt-0.5 sm:pt-0">
                  <div className="text-xs font-semibold text-ink whitespace-nowrap">
                    {start}
                  </div>
                  {end && (
                    <div className="text-[11px] text-slate-400 whitespace-nowrap mt-0.5">
                      to {end}
                    </div>
                  )}
                </div>

                {/* Checkbox button */}
                <button
                  onClick={() => toggleTask(task.id)}
                  className={`flex-shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors mt-1 sm:mt-0 ${
                    task.completed
                      ? 'bg-emerald border-emerald text-white'
                      : 'border-slate-600 hover:border-primary bg-surface-card'
                  }`}
                  aria-label={`Mark ${task.title} as ${task.completed ? 'incomplete' : 'complete'}`}
                >
                  {task.completed && <Check size={12} strokeWidth={3} />}
                </button>

                {/* Task Title (comma-separated items rendered as clean capitalized chips) & Note */}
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
                      <h4 className={`text-sm font-medium tracking-tight text-ink ${
                        task.completed ? 'line-through text-slate-500' : ''
                      }`}>
                        {parts[0]}
                      </h4>
                    );
                  })()}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-xs text-slate-500">
                    <span className="capitalize font-medium text-slate-400">
                      {task.category}
                    </span>
                    {task.notes && (
                      <>
                        <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
                        <span className="text-slate-400 break-words">
                          {task.notes}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => deleteTask(task.id)}
                  className="text-slate-500 hover:text-rose p-1.5 rounded-md hover:bg-rose/10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity"
                  title="Delete task"
                  aria-label={`Delete ${task.title}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Connected Daily Goals for Selected Date */}
      {(() => {
        const activeDailyGoals = goals.filter(g => {
          if (g.type !== 'daily') return false;
          if (g.startDate && g.endDate) {
            return selectedDateStr >= g.startDate && selectedDateStr <= g.endDate;
          }
          return g.targetDate === selectedDateStr;
        });

        if (activeDailyGoals.length === 0) return null;

        const toggleGoalForDate = (id: string) => {
          if (!setGoals) return;
          setGoals(
            goals.map(g => {
              if (g.id !== id) return g;
              if (g.startDate && g.endDate) {
                const dates = g.completedDates || [];
                const done = dates.includes(selectedDateStr);
                return {
                  ...g,
                  completedDates: done
                    ? dates.filter(d => d !== selectedDateStr)
                    : [...dates, selectedDateStr]
                };
              }
              return { ...g, completed: !g.completed };
            })
          );
        };

        const doneCount = activeDailyGoals.filter(g =>
          (g.startDate && g.endDate) ? g.completedDates?.includes(selectedDateStr) : g.completed
        ).length;

        return (
          <div className="pt-4 border-t border-border-subtle space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target size={15} className="text-emerald" />
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Goals for This Day ({doneCount}/{activeDailyGoals.length})
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Synced with your Goals &amp; Milestones calendar.
                  </p>
                </div>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(AppView.GOALS)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary-light hover:text-ink transition-colors whitespace-nowrap"
                >
                  <span>View Calendar</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>

            <div className="space-y-2">
              {activeDailyGoals.map(goal => {
                const isDone = (goal.startDate && goal.endDate)
                  ? goal.completedDates?.includes(selectedDateStr)
                  : goal.completed;
                return (
                  <div
                    key={goal.id}
                    className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                      isDone
                        ? 'bg-dark/40 border-border-subtle opacity-65'
                        : 'bg-surface border-border-subtle hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleGoalForDate(goal.id)}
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
                      <span className={`text-sm font-medium block truncate ${
                        isDone ? 'line-through text-slate-500' : 'text-ink'
                      }`}>
                        {goal.title}
                      </span>
                      {goal.dailyTarget && (
                        <span className="text-[11px] text-primary-light">{goal.dailyTarget}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
