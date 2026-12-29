import { asc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { goals, skills, tasks, users } from './schema.ts';

const DEFAULT_PROFILE = {
  name: 'Alex Mercer',
  role: 'Full-Stack Systems Engineer',
  bio: 'Morning peak focus between 8:00 AM - 11:30 AM for high-leverage architectural design. Dedicated 45m workout in late afternoon. Evening reserved for skill discovery, reading, and deep learning synthesis.',
  longTermGoals:
    'Lead autonomous engineering architectures, publish open-source research on multi-agent intelligence, and run a sub-3:30 marathon in 2026.',
  avatar: '',
};

export interface TaskInput {
  id: string;
  date: string;
  time: string;
  title: string;
  category: string;
  completed: boolean;
  notes?: string;
  isRoutine: boolean;
}

export interface GoalInput {
  id: string;
  title: string;
  type: string;
  targetDate: string;
  startDate?: string;
  endDate?: string;
  durationValue?: number;
  durationUnit?: string;
  dailyTarget?: string;
  completed: boolean;
  completedDates?: string[];
}

export interface SkillInput {
  name: string;
  category: string;
  proficiency: number;
  reasoning: string;
}

export interface ProfileInput {
  name?: string;
  role?: string;
  bio?: string;
  longTermGoals?: string;
  avatar?: string;
  theme?: 'dark' | 'light';
}

function wrapDbError(context: string, error: unknown): Error {
  console.error(`${context}:`, error);
  return new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  defaults?: { name?: string; avatar?: string },
) {
  try {
    const initialName = defaults?.name?.trim() || DEFAULT_PROFILE.name;
    const initialAvatar = defaults?.avatar || '';
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        name: initialName,
        role: DEFAULT_PROFILE.role,
        bio: DEFAULT_PROFILE.bio,
        longTermGoals: DEFAULT_PROFILE.longTermGoals,
        avatar: initialAvatar,
        theme: 'dark',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();
    return result[0];
  } catch (error) {
    throw wrapDbError('Database user upsert failed', error);
  }
}

export async function getUserWorkspace(
  uid: string,
  email: string,
  defaults?: { name?: string; avatar?: string },
) {
  try {
    const user = await getOrCreateUser(uid, email, defaults);
    const [taskRows, goalRows, skillRows] = await Promise.all([
      db
        .select()
        .from(tasks)
        .where(eq(tasks.userId, user.id))
        .orderBy(asc(tasks.id)),
      db
        .select()
        .from(goals)
        .where(eq(goals.userId, user.id))
        .orderBy(asc(goals.id)),
      db
        .select()
        .from(skills)
        .where(eq(skills.userId, user.id))
        .orderBy(asc(skills.id)),
    ]);

    return {
      profile: {
        name: user.name,
        role: user.role,
        bio: user.bio,
        longTermGoals: user.longTermGoals,
        avatar: user.avatar,
      },
      theme: user.theme === 'light' ? 'light' : 'dark',
      tasks: taskRows.map((t) => ({
        id: t.clientId,
        date: t.date,
        time: t.time,
        title: t.title,
        category: t.category,
        completed: t.completed,
        notes: t.notes ?? undefined,
        isRoutine: t.isRoutine,
      })),
      goals: goalRows.map((g) => ({
        id: g.clientId,
        title: g.title,
        type: g.type,
        targetDate: g.targetDate,
        startDate: g.startDate ?? undefined,
        endDate: g.endDate ?? undefined,
        durationValue: g.durationValue ?? undefined,
        durationUnit: g.durationUnit ?? undefined,
        dailyTarget: g.dailyTarget ?? undefined,
        completed: g.completed,
        completedDates: Array.isArray(g.completedDates) ? g.completedDates : [],
      })),
      skills: skillRows.map((s) => ({
        name: s.name,
        category: s.category,
        proficiency: s.proficiency,
        reasoning: s.reasoning,
      })),
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'Database operation failed. Please try again later.') {
      throw error;
    }
    throw wrapDbError('Database workspace load failed', error);
  }
}

export async function updateUserProfile(
  uid: string,
  email: string,
  input: ProfileInput,
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof input.name === 'string') updates.name = input.name.trim() || user.name;
    if (typeof input.role === 'string') updates.role = input.role.trim();
    if (typeof input.bio === 'string') updates.bio = input.bio;
    if (typeof input.longTermGoals === 'string') updates.longTermGoals = input.longTermGoals;
    if (typeof input.avatar === 'string') updates.avatar = input.avatar;
    if (input.theme === 'light' || input.theme === 'dark') updates.theme = input.theme;

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id))
      .returning();

    return {
      profile: {
        name: updated.name,
        role: updated.role,
        bio: updated.bio,
        longTermGoals: updated.longTermGoals,
        avatar: updated.avatar,
      },
      theme: updated.theme === 'light' ? 'light' : 'dark',
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'Database operation failed. Please try again later.') {
      throw error;
    }
    throw wrapDbError('Database profile update failed', error);
  }
}

export async function replaceUserTasks(
  uid: string,
  email: string,
  incoming: TaskInput[],
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const allowedCategories = new Set(['work', 'health', 'learning', 'personal']);
    const seen = new Set<string>();
    const cleanRows = incoming
      .filter((t) => t && typeof t.id === 'string' && t.id.trim() && !seen.has(t.id) && (seen.add(t.id), true))
      .slice(0, 500)
      .map((t) => ({
        userId: user.id,
        clientId: t.id.slice(0, 128),
        date: typeof t.date === 'string' ? t.date.slice(0, 32) : new Date().toISOString().split('T')[0],
        time: typeof t.time === 'string' ? t.time.slice(0, 64) : 'Anytime',
        title: typeof t.title === 'string' ? t.title.slice(0, 300) : '',
        category: allowedCategories.has(t.category) ? t.category : 'personal',
        completed: Boolean(t.completed),
        notes: typeof t.notes === 'string' ? t.notes.slice(0, 1000) : null,
        isRoutine: t.isRoutine !== undefined ? Boolean(t.isRoutine) : true,
      }));

    await db.transaction(async (tx) => {
      await tx.delete(tasks).where(eq(tasks.userId, user.id));
      if (cleanRows.length > 0) {
        await tx.insert(tasks).values(cleanRows);
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'Database operation failed. Please try again later.') {
      throw error;
    }
    throw wrapDbError('Database tasks sync failed', error);
  }
}

export async function replaceUserGoals(
  uid: string,
  email: string,
  incoming: GoalInput[],
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const allowedTypes = new Set(['daily', 'weekly', 'monthly']);
    const allowedUnits = new Set(['days', 'weeks', 'months']);
    const seen = new Set<string>();
    const cleanRows = incoming
      .filter((g) => g && typeof g.id === 'string' && g.id.trim() && !seen.has(g.id) && (seen.add(g.id), true))
      .slice(0, 300)
      .map((g) => ({
        userId: user.id,
        clientId: g.id.slice(0, 128),
        title: typeof g.title === 'string' ? g.title.slice(0, 300) : '',
        type: allowedTypes.has(g.type) ? g.type : 'daily',
        targetDate: typeof g.targetDate === 'string' ? g.targetDate.slice(0, 32) : new Date().toISOString().split('T')[0],
        startDate: typeof g.startDate === 'string' ? g.startDate.slice(0, 32) : null,
        endDate: typeof g.endDate === 'string' ? g.endDate.slice(0, 32) : null,
        durationValue: typeof g.durationValue === 'number' && Number.isFinite(g.durationValue) ? Math.max(1, Math.round(g.durationValue)) : null,
        durationUnit: typeof g.durationUnit === 'string' && allowedUnits.has(g.durationUnit) ? g.durationUnit : null,
        dailyTarget: typeof g.dailyTarget === 'string' ? g.dailyTarget.slice(0, 200) : null,
        completed: Boolean(g.completed),
        completedDates: Array.isArray(g.completedDates)
          ? g.completedDates.filter((d): d is string => typeof d === 'string').slice(0, 400)
          : [],
      }));

    await db.transaction(async (tx) => {
      await tx.delete(goals).where(eq(goals.userId, user.id));
      if (cleanRows.length > 0) {
        await tx.insert(goals).values(cleanRows);
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'Database operation failed. Please try again later.') {
      throw error;
    }
    throw wrapDbError('Database goals sync failed', error);
  }
}

export async function replaceUserSkills(
  uid: string,
  email: string,
  incoming: SkillInput[],
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const allowedCategories = new Set(['technical', 'soft', 'creative']);
    const seen = new Set<string>();
    const cleanRows = incoming
      .filter((s) => s && typeof s.name === 'string' && s.name.trim())
      .filter((s) => {
        const key = s.name.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 200)
      .map((s) => ({
        userId: user.id,
        name: s.name.trim().slice(0, 200),
        category: allowedCategories.has(s.category) ? s.category : 'soft',
        proficiency:
          typeof s.proficiency === 'number' && Number.isFinite(s.proficiency)
            ? Math.max(0, Math.min(100, Math.round(s.proficiency)))
            : 0,
        reasoning: typeof s.reasoning === 'string' ? s.reasoning.slice(0, 1000) : '',
      }));

    await db.transaction(async (tx) => {
      await tx.delete(skills).where(eq(skills.userId, user.id));
      if (cleanRows.length > 0) {
        await tx.insert(skills).values(cleanRows);
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'Database operation failed. Please try again later.') {
      throw error;
    }
    throw wrapDbError('Database skills sync failed', error);
  }
}

export async function resetUserWorkspace(uid: string, email: string) {
  try {
    const user = await getOrCreateUser(uid, email);
    await db.transaction(async (tx) => {
      await tx.delete(tasks).where(eq(tasks.userId, user.id));
      await tx.delete(goals).where(eq(goals.userId, user.id));
      await tx.delete(skills).where(eq(skills.userId, user.id));
      await tx
        .update(users)
        .set({
          name: DEFAULT_PROFILE.name,
          role: DEFAULT_PROFILE.role,
          bio: DEFAULT_PROFILE.bio,
          longTermGoals: DEFAULT_PROFILE.longTermGoals,
          avatar: '',
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));
    });
    return {
      profile: { ...DEFAULT_PROFILE },
      tasks: [],
      goals: [],
      skills: [],
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'Database operation failed. Please try again later.') {
      throw error;
    }
    throw wrapDbError('Database reset failed', error);
  }
}
