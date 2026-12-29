import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { requireAuth, type AuthRequest } from "./src/middleware/auth.ts";
import {
  getUserWorkspace,
  updateUserProfile,
  replaceUserTasks,
  replaceUserGoals,
  replaceUserSkills,
  resetUserWorkspace,
} from "./src/db/lifeorbit.ts";

let aiClient: GoogleGenAI | null = null;

function getAIClient(): GoogleGenAI | null {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Resilient helper for calling Gemini with retry and fallback
async function generateContentWithRetry(params: {
  contents: string;
  config?: any;
  preferredModel?: string;
}) {
  const client = getAIClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  // Use fast, high-quota models; avoid low-RPM models that trigger 429 free tier quota exhaustion
  const models = [
    params.preferredModel || "gemini-2.5-flash",
    "gemini-2.5-flash-lite"
  ];

  let lastError: any = null;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await client.models.generateContent({
          model,
          contents: params.contents,
          config: params.config,
        });
        return response;
      } catch (err: any) {
        lastError = err;
        const statusCode = err?.status || err?.code || err?.statusCode;
        const isTransient = statusCode === 503 || statusCode === 429 || err?.message?.includes("high demand") || err?.message?.includes("UNAVAILABLE") || err?.message?.includes("RESOURCE_EXHAUSTED");
        
        if (isTransient && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          continue;
        }
        break;
      }
    }
  }

  throw lastError;
}

const FALLBACK_GENERAL_SKILLS = [
  {
    name: "Prompt Engineering & AI Literacy",
    category: "technical",
    proficiency: 0,
    reasoning: "Essential for modern workflow automation, productivity, and leveraging AI tools in any field."
  },
  {
    name: "Critical Thinking & Strategic Problem Solving",
    category: "soft",
    proficiency: 0,
    reasoning: "Crucial for navigating complex challenges, evaluating AI outputs, and driving initiatives."
  },
  {
    name: "Clear Communication & Storytelling",
    category: "soft",
    proficiency: 0,
    reasoning: "High-impact skill for cross-functional collaboration, leadership, and pitching ideas effectively."
  },
  {
    name: "Data Analysis & Metrics Interpretation",
    category: "technical",
    proficiency: 0,
    reasoning: "High-demand capability for making data-informed decisions across product, operations, and growth."
  },
  {
    name: "Adaptive Learning & Meta-Learning",
    category: "creative",
    proficiency: 0,
    reasoning: "The ability to rapidly master new technologies and mental models in a fast-evolving market."
  }
];

function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`;
}

function formatRange(startMin: number, endMin: number): string {
  return `${formatMinutesToTime(startMin)} - ${formatMinutesToTime(endMin)}`;
}

function inferCategory(title: string): "work" | "health" | "learning" | "personal" {
  const lower = title.toLowerCase();
  if (/(learn|study|read|course|java|python|practice|class|exam|book|notes|revision)/.test(lower)) {
    return "learning";
  }
  if (/(gym|walk|run|jog|exercise|workout|yoga|stretch|sleep|lunch|dinner|breakfast|rest|nap|meditat)/.test(lower)) {
    return "health";
  }
  if (/(resume|cv|work|project|meeting|office|job|apply|email|client|code|build|design|report|task)/.test(lower)) {
    return "work";
  }
  return "personal";
}

function splitGoalsList(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/[,;\n]+|\s+\band\b\s+/i)
    .map((item) => item.trim().replace(/^(?:[-•*]\s+|\d+[.)]\s+)/, ""))
    .filter((item) => item.length > 0)
    .map((item) => item.charAt(0).toUpperCase() + item.slice(1));
}

function extractDurationMinutes(title: string, fallbackMinutes: number): number {
  const minMatch = title.match(/\b(\d+)\s*(?:min|mins|minute|minutes)\b/i);
  if (minMatch) {
    return Math.max(15, Math.min(120, parseInt(minMatch[1], 10)));
  }
  const hrMatch = title.match(/\b(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/i);
  if (hrMatch) {
    return Math.max(30, Math.min(180, Math.round(parseFloat(hrMatch[1]) * 60)));
  }
  return fallbackMinutes;
}

function getFallbackSchedule(_userProfile: any, goals: string) {
  const parsedTasks = splitGoalsList(goals || "");
  const taskItems =
    parsedTasks.length > 0
      ? parsedTasks
      : ["Main task of the day", "Study or learn something new", "Organize emails and notes"];

  const hasExerciseTask = taskItems.some((item) =>
    /(walk|run|jog|gym|workout|exercise|yoga|stretch)/i.test(item)
  );

  const schedule: Array<{
    time: string;
    title: string;
    category: "work" | "health" | "learning" | "personal";
    notes: string;
  }> = [
    {
      time: formatRange(7 * 60, 8 * 60),
      title: "Wake Up & Breakfast",
      category: "health",
      notes: "Drink water, freshen up, and eat a simple breakfast."
    }
  ];

  // Morning slots before lunch (08:30 AM to 12:30 PM)
  const morningTasks = taskItems.slice(0, 2);
  let cursor = 8 * 60 + 30;
  morningTasks.forEach((taskTitle, index) => {
    const duration = extractDurationMinutes(taskTitle, 90);
    const end = Math.min(cursor + duration, 12 * 60 + 30);
    schedule.push({
      time: formatRange(cursor, end),
      title: taskTitle,
      category: inferCategory(taskTitle),
      notes: "Focus on this one task and keep distractions away."
    });
    cursor = end;
    if (index === 0 && morningTasks.length > 1 && cursor + 15 < 12 * 60 + 30) {
      schedule.push({
        time: formatRange(cursor, cursor + 15),
        title: "Short Break",
        category: "health",
        notes: "Stand up, stretch, and drink some water."
      });
      cursor += 15;
    }
  });

  // Lunch & Rest
  schedule.push({
    time: formatRange(12 * 60 + 30, 13 * 60 + 30),
    title: "Lunch & Rest",
    category: "health",
    notes: "Have lunch, step away from your screen, and take a break."
  });

  // Afternoon slots (02:00 PM to 05:30 PM)
  const afternoonTasks = taskItems.slice(2);
  cursor = 14 * 60;
  if (afternoonTasks.length === 0) {
    schedule.push({
      time: formatRange(14 * 60, 15 * 60 + 30),
      title: "Review & Finish Pending Work",
      category: "work",
      notes: "Wrap up anything left over from the morning."
    });
    schedule.push({
      time: formatRange(15 * 60 + 30, 15 * 60 + 45),
      title: "Tea / Short Break",
      category: "health",
      notes: "Take a quick pause and relax your eyes."
    });
    schedule.push({
      time: formatRange(16 * 60, 17 * 60),
      title: "Learning & Reading",
      category: "learning",
      notes: "Spend an hour practicing a skill or reading."
    });
  } else {
    const slotBudget = Math.max(45, Math.min(75, Math.floor((210 - Math.max(0, afternoonTasks.length - 1) * 15) / afternoonTasks.length)));
    afternoonTasks.forEach((taskTitle, index) => {
      if (cursor >= 17 * 60 + 30) return;
      const duration = extractDurationMinutes(taskTitle, slotBudget);
      const end = Math.min(cursor + duration, 17 * 60 + 30);
      schedule.push({
        time: formatRange(cursor, end),
        title: taskTitle,
        category: inferCategory(taskTitle),
        notes: "Take your time and work steadily through this task."
      });
      cursor = end;
      if (index < afternoonTasks.length - 1 && cursor + 15 < 17 * 60 + 15) {
        schedule.push({
          time: formatRange(cursor, cursor + 15),
          title: "Short Break",
          category: "health",
          notes: "Stretch, rest your eyes, and grab a drink."
        });
        cursor += 15;
      }
    });
  }

  // Evening routine
  if (!hasExerciseTask) {
    schedule.push({
      time: formatRange(17 * 60 + 30, 18 * 60 + 30),
      title: "Walk or Exercise",
      category: "health",
      notes: "Go for a walk, stretch, or do a light workout."
    });
  }
  schedule.push(
    {
      time: formatRange(19 * 60 + 30, 20 * 60 + 30),
      title: "Dinner & Relax",
      category: "personal",
      notes: "Eat dinner and unwind with family, friends, or a hobby."
    },
    {
      time: formatRange(20 * 60 + 30, 21 * 60),
      title: "Plan Tomorrow",
      category: "personal",
      notes: "Check what you finished today and note tomorrow's top tasks."
    },
    {
      time: formatRange(22 * 60, 22 * 60 + 30),
      title: "Wind Down & Sleep",
      category: "health",
      notes: "Put your phone aside and get ready for a good night's sleep."
    }
  );

  return schedule;
}

function getFallbackSkillsFromText(input: string) {
  const text = (input || "").toLowerCase();
  const detected = [];

  if (text.includes("code") || text.includes("develop") || text.includes("program") || text.includes("software") || text.includes("app") || text.includes("tech")) {
    detected.push({
      name: "Software & Technical Architecture",
      category: "technical",
      proficiency: 78,
      reasoning: "Demonstrated through software development, coding activities, and technical problem solving."
    });
  }
  if (text.includes("lead") || text.includes("manage") || text.includes("team") || text.includes("project") || text.includes("organize")) {
    detected.push({
      name: "Project Management & Leadership",
      category: "soft",
      proficiency: 82,
      reasoning: "Evident from team coordination, planning, and goal organization."
    });
  }
  if (text.includes("design") || text.includes("creative") || text.includes("write") || text.includes("art") || text.includes("content")) {
    detected.push({
      name: "Creative Content & Design Thinking",
      category: "creative",
      proficiency: 75,
      reasoning: "Reflected in creative ideation, visual design, or content creation."
    });
  }
  if (text.includes("data") || text.includes("analyze") || text.includes("research") || text.includes("metrics")) {
    detected.push({
      name: "Analytical Research & Data Synthesis",
      category: "technical",
      proficiency: 80,
      reasoning: "Highlighted by data evaluation, research methods, and analytical exploration."
    });
  }

  // Ensure default skills if none matched keywords
  if (detected.length === 0) {
    detected.push(
      {
        name: "Goal Structuring & Task Execution",
        category: "soft",
        proficiency: 75,
        reasoning: "Demonstrated capability in identifying objectives and structuring daily execution."
      },
      {
        name: "Self-Directed Learning",
        category: "creative",
        proficiency: 80,
        reasoning: "Proactive drive to explore personal development, skill growth, and new disciplines."
      }
    );
  }

  return detected;
}

function getFallbackWeaknesses(text: string) {
  return {
    weaknesses: [
      "Task Prioritization & Time-Blocking Consistency",
      "Context Switching & Distraction Management",
      "Sustained Energy Pacing Across Deep Work Sprints"
    ],
    courses: [
      {
        title: "Deep Work: Rules for Focused Success",
        platform: "Book / Audio",
        type: "Article",
        description: "Frameworks for cultivating deep concentration and eliminating shallow distraction.",
        focusArea: "Context Switching & Distraction Management"
      },
      {
        title: "Building a Second Brain & Productivity Systems",
        platform: "Online Workshop",
        type: "Course",
        description: "Methods for organizing digital knowledge, projects, and structured priority queues.",
        focusArea: "Task Prioritization & Time-Blocking Consistency"
      },
      {
        title: "Ultradian Rhythm & Energy Optimization Sprints",
        platform: "Practical Guide",
        type: "Exercise",
        description: "Actionable 90-minute focus routines aligned with natural biological recovery cycles.",
        focusArea: "Sustained Energy Pacing Across Deep Work Sprints"
      }
    ]
  };
}

function getFallbackCareerRecommendations(skills: any[], userProfile: any) {
  const role = userProfile?.role || "Professional";
  return [
    {
      role: `Senior ${role} / Specialist Lead`,
      matchScore: 88,
      description: "Leverages your demonstrated problem-solving foundation and project execution to take on higher-impact scope.",
      requiredSkills: ["Strategic Roadmapping", "Cross-functional Leadership", "Systems Architecture"],
      growthPlan: [
        "Take ownership of end-to-end milestone delivery",
        "Deepen domain-specific technical mastery",
        "Mentor colleagues to strengthen leadership presence"
      ]
    },
    {
      role: "Solutions & Product Consultant",
      matchScore: 82,
      description: "Combines analytical thinking with clear communication to bridge technical capabilities and user outcomes.",
      requiredSkills: ["Stakeholder Management", "Product Discovery", "Technical Prototyping"],
      growthPlan: [
        "Build portfolio case studies showcasing measurable outcomes",
        "Practice communicating complex systems to non-technical stakeholders",
        "Learn core metrics and data-driven prioritization frameworks"
      ]
    },
    {
      role: "AI-Augmented Operations & Strategy Lead",
      matchScore: 78,
      description: "Applies modern tooling and process optimization to scale organizational efficiency and strategic initiatives.",
      requiredSkills: ["Workflow Automation", "Data-Driven Strategy", "Change Management"],
      growthPlan: [
        "Implement automated pipelines for repetitive tasks",
        "Master analytics tools and dashboard synthesis",
        "Lead pilot efficiency initiatives within your current scope"
      ]
    }
  ];
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "2mb" }));

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Authenticated Workspace Data Routes (Cloud SQL PostgreSQL)
  app.get("/api/data", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? "";
      const workspace = await getUserWorkspace(uid, email, {
        name: req.user!.name,
        avatar: req.user!.picture,
      });
      res.json(workspace);
    } catch (error) {
      console.error("GET /api/data failed:", error);
      res.status(500).json({ error: "Unable to load your saved data right now." });
    }
  });

  app.put("/api/profile", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? "";
      const result = await updateUserProfile(uid, email, req.body || {});
      res.json(result);
    } catch (error) {
      console.error("PUT /api/profile failed:", error);
      res.status(500).json({ error: "Unable to save your profile right now." });
    }
  });

  app.put("/api/tasks", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? "";
      const incoming = Array.isArray(req.body?.tasks) ? req.body.tasks : [];
      await replaceUserTasks(uid, email, incoming);
      res.json({ ok: true });
    } catch (error) {
      console.error("PUT /api/tasks failed:", error);
      res.status(500).json({ error: "Unable to save your tasks right now." });
    }
  });

  app.put("/api/goals", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? "";
      const incoming = Array.isArray(req.body?.goals) ? req.body.goals : [];
      await replaceUserGoals(uid, email, incoming);
      res.json({ ok: true });
    } catch (error) {
      console.error("PUT /api/goals failed:", error);
      res.status(500).json({ error: "Unable to save your goals right now." });
    }
  });

  app.put("/api/skills", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? "";
      const incoming = Array.isArray(req.body?.skills) ? req.body.skills : [];
      await replaceUserSkills(uid, email, incoming);
      res.json({ ok: true });
    } catch (error) {
      console.error("PUT /api/skills failed:", error);
      res.status(500).json({ error: "Unable to save your skills right now." });
    }
  });

  app.delete("/api/data", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? "";
      const resetState = await resetUserWorkspace(uid, email);
      res.json(resetState);
    } catch (error) {
      console.error("DELETE /api/data failed:", error);
      res.status(500).json({ error: "Unable to reset your saved data right now." });
    }
  });

  // 1. Generate Daily Schedule
  app.post("/api/schedule", async (req, res) => {
    const { userProfile, goals } = req.body;
    try {
      const context = `
        User Profile:
        - Name: ${userProfile?.name || 'User'}
        - Role/Status: ${userProfile?.role || 'Not specified'}
        - Bio/Routine Preferences: "${userProfile?.bio || ''}"
        - Long Term Goals: "${userProfile?.longTermGoals || ''}"
      `;

      const prompt = `
        Create a simple, realistic daily routine schedule for this person:
        ${context}

        Their tasks/goals for today are: "${goals || ''}".

        STRICT RULES:
        1. Use SIMPLE, everyday words anyone can understand (for example: "Wake Up & Breakfast", "Short Break", "Lunch & Rest", "Walk or Exercise", "Dinner & Relax", "Wind Down & Sleep"). Never use fancy or corporate phrases like "Nutritious", "Hydration", "Deep Work", "Deliberate Learning", "Deliverables", or "Execute".
        2. If the user listed multiple tasks (separated by commas, "and", or new lines), DIVIDE each task into its OWN SEPARATE time block at a DIFFERENT time of day. Never combine two user tasks into one block and never cut off a task title.
        3. Put short 15-minute breaks and meals between tasks so it is realistic to actually follow.
        4. For every single item, set "time" as BOTH starting AND ending time in 12-hour format like "08:30 AM - 10:00 AM" or "12:30 PM - 01:30 PM".
        5. Keep "notes" to one short, plain-English sentence.
      `;

      const response = await generateContentWithRetry({
        preferredModel: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time: { type: Type.STRING, description: "Start and end time (e.g., 08:30 AM - 10:00 AM)" },
                title: { type: Type.STRING, description: "Short, simple title for one task (e.g., Lunch & Rest)" },
                category: { type: Type.STRING, enum: ['work', 'health', 'learning', 'personal'] },
                notes: { type: Type.STRING, description: "One short, simple sentence of advice" }
              },
              required: ['time', 'title', 'category']
            }
          }
        }
      });

      const tasks = JSON.parse(response.text || "[]");
      res.json({ tasks: tasks.length > 0 ? tasks : getFallbackSchedule(userProfile, goals) });
    } catch {
      res.json({ tasks: getFallbackSchedule(userProfile, goals) });
    }
  });

  // 2. Analyze User Skills
  app.post("/api/skills/analyze", async (req, res) => {
    const { journalEntry, experience } = req.body;
    try {
      const prompt = `
        Analyze the following user input regarding their daily activities, hobbies, and past experiences.
        Input: "${journalEntry || ''} ${experience || ''}"
        Identify their potential skills (both soft and hard skills). Rate proficiency based on confidence in text (0-100).
      `;

      const response = await generateContentWithRetry({
        preferredModel: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                category: { type: Type.STRING, enum: ['technical', 'soft', 'creative'] },
                proficiency: { type: Type.NUMBER },
                reasoning: { type: Type.STRING, description: "Why this skill was identified based on input" }
              },
              required: ['name', 'category', 'proficiency', 'reasoning']
            }
          }
        }
      });

      const skills = JSON.parse(response.text || "[]");
      res.json({ skills: skills.length > 0 ? skills : getFallbackSkillsFromText(`${journalEntry || ''} ${experience || ''}`) });
    } catch {
      res.json({ skills: getFallbackSkillsFromText(`${journalEntry || ''} ${experience || ''}`) });
    }
  });

  // 3. Analyze Weaknesses From Text
  app.post("/api/skills/weaknesses", async (req, res) => {
    const { text } = req.body;
    try {
      const prompt = `
        Analyze the following user description of their daily life and experiences:
        "${text || ''}"

        Task:
        1. Identify 3 potential weaknesses, bad habits, or areas where they might be lacking skills based on their description (e.g., if they mention procrastination, lack of organization, or a specific missing technical skill).
        2. Recommend 3 specific learning resources (Courses, Articles, or Practical Exercises) to help them improve these weaknesses.
      `;

      const response = await generateContentWithRetry({
        preferredModel: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weaknesses: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "List of identified weaknesses or areas for improvement"
              },
              courses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    platform: { type: Type.STRING, description: "e.g. Coursera, Youtube, Book, etc." },
                    type: { type: Type.STRING, enum: ['Course', 'Article', 'Exercise'] },
                    description: { type: Type.STRING },
                    focusArea: { type: Type.STRING, description: "Which weakness this addresses" }
                  },
                  required: ['title', 'platform', 'type', 'description', 'focusArea']
                }
              }
            },
            required: ['weaknesses', 'courses']
          }
        }
      });

      const data = JSON.parse(response.text || "{}");
      if (data.weaknesses && data.courses && data.weaknesses.length > 0) {
        res.json(data);
      } else {
        res.json(getFallbackWeaknesses(text || ""));
      }
    } catch {
      res.json(getFallbackWeaknesses(text || ""));
    }
  });

  // 4. Career Recommendations
  app.post("/api/skills/career", async (req, res) => {
    const { skills, userProfile } = req.body;
    try {
      const skillNames = (skills || []).map((s: any) => s.name).join(", ");
      
      const context = `
        User Name: ${userProfile?.name || 'User'}
        Current Role: ${userProfile?.role || 'Not specified'}
        Background/Bio: ${userProfile?.bio || ''}
        Long Term Goals: ${userProfile?.longTermGoals || ''}
      `;

      const prompt = `
        Act as a career coach.
        Based on the user's profile and their identified skills, suggest 3 career paths or roles that would fit this person.
        
        User Profile:
        ${context}

        Identified Skills: ${skillNames}

        Your recommendations should bridge their current role/skills to their long term goals if possible.
        Also suggest a growth plan to achieve these roles.
      `;

      const response = await generateContentWithRetry({
        preferredModel: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                role: { type: Type.STRING },
                matchScore: { type: Type.NUMBER, description: "0-100 match based on current skills and profile" },
                description: { type: Type.STRING, description: "Why this fits their profile and skills" },
                requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                growthPlan: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Steps to take" }
              },
              required: ['role', 'matchScore', 'description', 'requiredSkills', 'growthPlan']
            }
          }
        }
      });

      const recommendations = JSON.parse(response.text || "[]");
      res.json({ recommendations: recommendations.length > 0 ? recommendations : getFallbackCareerRecommendations(skills, userProfile) });
    } catch {
      res.json({ recommendations: getFallbackCareerRecommendations(skills, userProfile) });
    }
  });

  // 5. General Skill Recommendations
  app.post("/api/skills/recommendations", async (req, res) => {
    try {
      const prompt = `
        List 5 highly valuable skills (mix of soft and tech) that are universally useful for career growth in the current market.
        Provide a reasoning for why they are important.
      `;

      const response = await generateContentWithRetry({
        preferredModel: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                category: { type: Type.STRING, enum: ['technical', 'soft', 'creative'] },
                proficiency: { type: Type.NUMBER, description: "Set to 0 as this is a recommendation" },
                reasoning: { type: Type.STRING }
              },
              required: ['name', 'category', 'reasoning']
            }
          }
        }
      });

      const skills = JSON.parse(response.text || "[]");
      res.json({ skills: skills.length > 0 ? skills : FALLBACK_GENERAL_SKILLS });
    } catch {
      res.json({ skills: FALLBACK_GENERAL_SKILLS });
    }
  });

  // 6. Generate Learning Plan
  app.post("/api/skills/learning-plan", async (req, res) => {
    const { tasks, skills, reflection } = req.body;
    try {
      const incompleteTasks = (tasks || []).filter((t: any) => !t.completed).map((t: any) => t.title).join(", ");
      const skillNames = (skills || []).map((s: any) => s.name).join(", ");
      
      const prompt = `
        Analyze the user's learning needs based on their activity.
        
        Context:
        - Incomplete Tasks (potential struggles): ${incompleteTasks || "None"}
        - Current Skills: ${skillNames || "None recorded"}
        - User Reflection: "${reflection || ''}"

        Task:
        1. Identify 3 potential weaknesses or areas for improvement.
        2. Recommend 3 specific learning resources (Courses, Articles, or Practical Exercises) to help them improve.
      `;

      const response = await generateContentWithRetry({
        preferredModel: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weaknesses: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "List of identified weaknesses or areas for improvement"
              },
              courses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    platform: { type: Type.STRING, description: "e.g. Coursera, Youtube, Book, etc." },
                    type: { type: Type.STRING, enum: ['Course', 'Article', 'Exercise'] },
                    description: { type: Type.STRING },
                    focusArea: { type: Type.STRING, description: "Which weakness this addresses" }
                  },
                  required: ['title', 'platform', 'type', 'description', 'focusArea']
                }
              }
            },
            required: ['weaknesses', 'courses']
          }
        }
      });

      const data = JSON.parse(response.text || "{}");
      if (data.weaknesses && data.courses && data.weaknesses.length > 0) {
        res.json(data);
      } else {
        res.json(getFallbackWeaknesses(reflection || ""));
      }
    } catch {
      res.json(getFallbackWeaknesses(reflection || ""));
    }
  });

  // Vite middleware for development vs static build in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
