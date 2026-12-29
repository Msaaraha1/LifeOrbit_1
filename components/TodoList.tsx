import React, { useState } from 'react';
import { Plus, Check, Trash2, ListTodo, Calendar as CalIcon } from 'lucide-react';
import { Task } from '../types';

interface TodoListProps {
  tasks: Task[];
  setTasks: (tasks: Task[]) => void;
  selectedDate: Date;
}

export const TodoList: React.FC<TodoListProps> = ({ tasks, setTasks, selectedDate }) => {
  const [newTodoTitle, setNewTodoTitle] = useState('');
  const [newTodoCategory, setNewTodoCategory] = useState<Task['category']>('personal');

  const currentDateStr = selectedDate.toISOString().split('T')[0];
  
  // Filter for Non-Routine (To-Do) items for the selected date
  const todoItems = tasks.filter(t => t.date === currentDateStr && !t.isRoutine);

  const handleAddTodo = () => {
    if (!newTodoTitle.trim()) return;
    
    const newTask: Task = {
      id: Math.random().toString(36).substr(2, 9),
      title: newTodoTitle,
      time: 'Anytime',
      category: newTodoCategory,
      completed: false,
      date: currentDateStr,
      isRoutine: false
    };

    setTasks([...tasks, newTask]);
    setNewTodoTitle('');
  };

  const toggleTask = (id: string) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const deleteTask = (id: string) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <ListTodo size={20} />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink">To-Do Queue</h2>
            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5 font-mono tabular-nums">
              <CalIcon size={12} /> 
              <span>{selectedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Input Bar */}
      <div className="bg-surface p-3.5 rounded-xl border border-border-subtle">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input 
            className="flex-grow bg-dark border border-border rounded-lg px-3.5 py-2.5 text-sm text-ink placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
            placeholder="Add a task..."
            value={newTodoTitle}
            onChange={(e) => setNewTodoTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
          />
          <select 
            className="bg-dark border border-border rounded-lg px-3 py-2.5 text-xs text-ink outline-none cursor-pointer focus:border-primary transition-colors"
            value={newTodoCategory}
            onChange={(e) => setNewTodoCategory(e.target.value as any)}
          >
            <option value="work">Work</option>
            <option value="health">Health</option>
            <option value="learning">Learning</option>
            <option value="personal">Personal</option>
          </select>
          <button 
            onClick={handleAddTodo}
            className="bg-primary hover:bg-primary-hover text-white px-5 py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap"
          >
            <Plus size={15} />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* Task List */}
      <div className="space-y-2.5">
        {todoItems.length === 0 ? (
          <div className="text-center py-14 bg-surface/30 rounded-xl border border-dashed border-border">
            <p className="text-xs text-slate-500">No ad-hoc tasks logged for this date.</p>
          </div>
        ) : (
          todoItems.map((task) => (
            <div 
              key={task.id}
              className={`flex items-center justify-between gap-4 p-4 rounded-xl border transition-all duration-150 group ${
                task.completed 
                  ? 'bg-dark/40 border-border-subtle opacity-65' 
                  : 'bg-surface border-border hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <button 
                  onClick={() => toggleTask(task.id)}
                  className={`flex-shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                    task.completed 
                      ? 'bg-primary border-primary text-white' 
                      : 'border-slate-600 hover:border-primary bg-surface-card'
                  }`}
                  aria-label={`Toggle ${task.title}`}
                >
                  {task.completed && <Check size={12} strokeWidth={3} />}
                </button>

                <div className="min-w-0 flex-1">
                  <h4 className={`text-sm font-medium tracking-tight ${task.completed ? 'line-through text-slate-500' : 'text-ink'}`}>
                    {task.title}
                  </h4>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                    <span className="capitalize text-slate-400 font-medium">{task.category}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono text-[11px] text-slate-500">Anytime</span>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => deleteTask(task.id)}
                className="text-slate-500 hover:text-rose p-1.5 rounded-md hover:bg-rose/10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity flex-shrink-0"
                title="Delete task"
                aria-label={`Delete ${task.title}`}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
