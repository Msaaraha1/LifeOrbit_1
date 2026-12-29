
export interface Task {
  id: string;
  date: string; // YYYY-MM-DD
  time: string;
  title: string;
  category: 'work' | 'health' | 'learning' | 'personal';
  completed: boolean;
  notes?: string;
  isRoutine: boolean; // true = Time-blocked Schedule, false = To-Do List
}

export interface Skill {
  name: string;
  category: 'technical' | 'soft' | 'creative';
  proficiency: number; // 0-100
  reasoning: string; // Why AI identified this
}

export interface CareerRecommendation {
  role: string;
  matchScore: number;
  description: string;
  requiredSkills: string[];
  growthPlan: string[];
}

export interface Course {
  title: string;
  platform: string;
  type: 'Course' | 'Article' | 'Exercise';
  description: string;
  focusArea: string; // The weakness this addresses
}

export interface LearningAnalysis {
  weaknesses: string[];
  courses: Course[];
}

export interface Goal {
  id: string;
  title: string;
  type: 'daily' | 'weekly' | 'monthly';
  targetDate: string; // YYYY-MM-DD. For simple goals. For ranges, acts as anchor or start.
  
  // Extended fields for Long Term Goals
  startDate?: string;
  endDate?: string;
  durationValue?: number;
  durationUnit?: 'days' | 'weeks' | 'months';
  dailyTarget?: string; // e.g. "1 hour", "10 pages"
  
  completed: boolean; // For simple single-day goals
  completedDates?: string[]; // For spanning goals, tracks specific dates completed (YYYY-MM-DD)
}

export interface UserProfile {
  name: string;
  role: string; // Job Title or Primary Role
  bio: string; // AI Context for routine
  longTermGoals: string;
  avatar?: string; // Base64 data URL or photo URL
}

export enum AppView {
  DASHBOARD = 'DASHBOARD',
  PLANNER = 'PLANNER',
  GOALS = 'GOALS',
  SKILLS = 'SKILLS',
  PROFILE = 'PROFILE'
}

export interface UserContext {
  bio: string;
  goals: string;
}
