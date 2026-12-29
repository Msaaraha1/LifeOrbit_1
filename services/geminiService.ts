import { Task, Skill, CareerRecommendation, LearningAnalysis, UserProfile } from "../types";

// Helper to generate a unique ID
const generateId = () => Math.random().toString(36).substring(2, 11);

export const generateDailySchedule = async (userProfile: UserProfile, goals: string): Promise<Task[]> => {
  try {
    const res = await fetch("/api/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userProfile, goals }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    const rawTasks = data.tasks || [];
    const todayStr = new Date().toISOString().split("T")[0];

    return rawTasks.map((t: any) => ({
      ...t,
      id: generateId(),
      completed: false,
      date: todayStr,
      isRoutine: true,
    }));
  } catch (error) {
    console.warn("Schedule request warning:", error);
    return [];
  }
};

export const analyzeUserSkills = async (journalEntry: string, experience: string): Promise<Skill[]> => {
  try {
    const res = await fetch("/api/skills/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ journalEntry, experience }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    return data.skills || [];
  } catch (error) {
    console.warn("Skill analysis warning:", error);
    return [];
  }
};

export const analyzeWeaknessesFromText = async (text: string): Promise<LearningAnalysis> => {
  try {
    const res = await fetch("/api/skills/weaknesses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    return {
      weaknesses: data.weaknesses || [],
      courses: data.courses || [],
    };
  } catch (error) {
    console.warn("Weakness analysis warning:", error);
    return { weaknesses: [], courses: [] };
  }
};

export const getCareerRecommendations = async (skills: Skill[], userProfile: UserProfile): Promise<CareerRecommendation[]> => {
  try {
    const res = await fetch("/api/skills/career", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skills, userProfile }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    return data.recommendations || [];
  } catch (error) {
    console.warn("Career recommendation warning:", error);
    return [];
  }
};

export const getGeneralSkillRecommendations = async (): Promise<Skill[]> => {
  try {
    const res = await fetch("/api/skills/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    return data.skills || [];
  } catch (error) {
    console.warn("General skills recommendation warning:", error);
    return [];
  }
};

export const generateLearningPlan = async (tasks: Task[], skills: Skill[], reflection: string): Promise<LearningAnalysis> => {
  try {
    const res = await fetch("/api/skills/learning-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tasks, skills, reflection }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    return {
      weaknesses: data.weaknesses || [],
      courses: data.courses || [],
    };
  } catch (error) {
    console.warn("Learning plan warning:", error);
    return { weaknesses: [], courses: [] };
  }
};
