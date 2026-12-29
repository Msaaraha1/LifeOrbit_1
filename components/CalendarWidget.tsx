import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Task, Goal } from '../types';

interface CalendarWidgetProps {
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  tasks?: Task[];
  goals?: Goal[];
  mode?: 'tasks' | 'goals' | 'combined';
}

export const CalendarWidget: React.FC<CalendarWidgetProps> = ({ 
  selectedDate, 
  setSelectedDate, 
  tasks = [], 
  goals = [], 
  mode = 'combined' 
}) => {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();

  const todayStr = new Date().toISOString().split('T')[0];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const handlePrevMonth = () => {
    setSelectedDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDate(new Date(year, month + 1, 1));
  };

  const handleDayClick = (day: number) => {
    setSelectedDate(new Date(year, month, day));
  };

  // Calculate status for each day based on mode (tasks, goals, or combined)
  const dayStatus = useMemo(() => {
    const status: Record<string, {
      total: number;
      completed: number;
      taskTotal: number;
      taskCompleted: number;
      goalTotal: number;
      goalCompleted: number;
    }> = {};

    const ensureDay = (dateStr: string) => {
      if (!status[dateStr]) {
        status[dateStr] = {
          total: 0,
          completed: 0,
          taskTotal: 0,
          taskCompleted: 0,
          goalTotal: 0,
          goalCompleted: 0
        };
      }
      return status[dateStr];
    };

    if (mode === 'tasks' || mode === 'combined') {
      tasks.forEach(task => {
        if (!task.isRoutine || !task.date) return;
        const entry = ensureDay(task.date);
        entry.taskTotal += 1;
        entry.total += 1;
        if (task.completed) {
          entry.taskCompleted += 1;
          entry.completed += 1;
        }
      });
    }

    if (mode === 'goals' || mode === 'combined') {
      goals
        .filter(g => g.type === 'daily' && (!g.startDate || !g.endDate))
        .forEach(goal => {
          if (!goal.targetDate) return;
          const entry = ensureDay(goal.targetDate);
          entry.goalTotal += 1;
          entry.total += 1;
          if (goal.completed) {
            entry.goalCompleted += 1;
            entry.completed += 1;
          }
        });

      goals
        .filter(g => g.type === 'daily' && g.startDate && g.endDate)
        .forEach(goal => {
          if (!goal.startDate || !goal.endDate) return;

          const currentDate = new Date(goal.startDate);
          const endDate = new Date(goal.endDate);
          let guard = 0;

          while (currentDate <= endDate && guard < 366) {
            const dateStr = currentDate.toISOString().split('T')[0];
            const entry = ensureDay(dateStr);
            entry.goalTotal += 1;
            entry.total += 1;
            if (goal.completedDates?.includes(dateStr)) {
              entry.goalCompleted += 1;
              entry.completed += 1;
            }
            currentDate.setDate(currentDate.getDate() + 1);
            guard += 1;
          }
        });
    }

    return status;
  }, [tasks, goals, mode]);

  const renderDays = () => {
    const days = [];
    
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<div key={`empty-${i}`} className="h-9 w-full" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = new Date(year, month, day).toISOString().split('T')[0];
      const isSelected = 
        selectedDate.getDate() === day && 
        selectedDate.getMonth() === month && 
        selectedDate.getFullYear() === year;
      const isToday = dateStr === todayStr;
      
      const stats = dayStatus[dateStr];
      let indicatorColor = 'bg-transparent';
      
      if (stats && stats.total > 0) {
        const percentage = stats.completed / stats.total;
        if (percentage === 1) indicatorColor = 'bg-emerald';
        else if (percentage >= 0.5) indicatorColor = 'bg-amber';
        else indicatorColor = 'bg-rose';
      }

      let tooltip: string | undefined;
      if (stats && stats.total > 0) {
        const parts: string[] = [];
        if (stats.taskTotal > 0) {
          parts.push(
            `${stats.taskCompleted}/${stats.taskTotal} ${stats.taskTotal === 1 ? 'task' : 'tasks'}`
          );
        }
        if (stats.goalTotal > 0) {
          parts.push(
            `${stats.goalCompleted}/${stats.goalTotal} ${stats.goalTotal === 1 ? 'goal' : 'goals'}`
          );
        }
        tooltip = `${monthNames[month]} ${day}: ${parts.join(' · ')}`;
      }

      days.push(
        <button
          key={day}
          type="button"
          onClick={() => handleDayClick(day)}
          title={tooltip}
          className={`h-8 sm:h-9 w-full rounded-[10px] flex flex-col items-center justify-center relative font-mono text-xs tabular-nums transition-colors ${
            isSelected 
              ? 'bg-primary text-white font-bold shadow-sm' 
              : isToday
              ? 'text-ink font-semibold ring-1 ring-primary/50 hover:bg-surface-elevated'
              : 'text-slate-300 hover:bg-surface-elevated hover:text-ink'
          }`}
        >
          <span>{day}</span>
          {stats && stats.total > 0 && (
            <span className={`absolute bottom-1 w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white/90' : indicatorColor}`} />
          )}
        </button>
      );
    }
    return days;
  };

  const selectedDateStr = selectedDate.toISOString().split('T')[0];
  const isViewingToday = selectedDateStr === todayStr;

  return (
    <div className="bg-surface p-4 rounded-2xl border border-border-subtle">
      <div className="flex justify-between items-center gap-2 mb-3">
        <h3 className="text-sm font-semibold text-ink tracking-tight truncate">
          {monthNames[month]} {year}
        </h3>
        <div className="flex items-center gap-1 flex-shrink-0">
          {!isViewingToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(new Date())}
              className="px-2 py-1 text-[11px] font-medium text-ink bg-surface-elevated hover:bg-slate-700 border border-border-subtle rounded-[10px] transition-colors mr-0.5"
              title="Jump to Today"
            >
              Today
            </button>
          )}
          <button 
            type="button"
            onClick={handlePrevMonth} 
            className="p-1.5 hover:bg-surface-elevated rounded-[10px] text-slate-400 hover:text-ink transition-colors"
            title="Previous month"
            aria-label="Previous month"
          >
            <ChevronLeft size={15} />
          </button>
          <button 
            type="button"
            onClick={handleNextMonth} 
            className="p-1.5 hover:bg-surface-elevated rounded-[10px] text-slate-400 hover:text-ink transition-colors"
            title="Next month"
            aria-label="Next month"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <div key={`day-${i}`} className="text-[11px] text-slate-500 font-mono h-5 flex items-center justify-center">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {renderDays()}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-[11px] text-slate-500 justify-center border-t border-border-subtle pt-2.5">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald"></span>
          <span>100%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber"></span>
          <span>50%+</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-rose"></span>
          <span>&lt;50%</span>
        </div>
      </div>
      {mode === 'combined' && (
        <p className="text-[10px] text-slate-500 text-center mt-1.5">
          Combined Daily Routine &amp; Goals
        </p>
      )}
    </div>
  );
};
