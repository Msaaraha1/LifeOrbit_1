import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull().default('Alex Mercer'),
  role: text('role').notNull().default('Full-Stack Systems Engineer'),
  bio: text('bio').notNull().default(''),
  longTermGoals: text('long_term_goals').notNull().default(''),
  avatar: text('avatar').notNull().default(''),
  theme: text('theme').notNull().default('dark'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const tasks = pgTable(
  'tasks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: text('client_id').notNull(),
    date: text('date').notNull(),
    time: text('time').notNull(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    completed: boolean('completed').notNull().default(false),
    notes: text('notes'),
    isRoutine: boolean('is_routine').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('tasks_user_client_id_idx').on(table.userId, table.clientId),
  ],
);

export const goals = pgTable(
  'goals',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: text('client_id').notNull(),
    title: text('title').notNull(),
    type: text('type').notNull(),
    targetDate: text('target_date').notNull(),
    startDate: text('start_date'),
    endDate: text('end_date'),
    durationValue: integer('duration_value'),
    durationUnit: text('duration_unit'),
    dailyTarget: text('daily_target'),
    completed: boolean('completed').notNull().default(false),
    completedDates: jsonb('completed_dates').$type<string[]>().default([]),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('goals_user_client_id_idx').on(table.userId, table.clientId),
  ],
);

export const skills = pgTable(
  'skills',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    category: text('category').notNull(),
    proficiency: integer('proficiency').notNull().default(0),
    reasoning: text('reasoning').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [uniqueIndex('skills_user_name_idx').on(table.userId, table.name)],
);

export const usersRelations = relations(users, ({ many }) => ({
  tasks: many(tasks),
  goals: many(goals),
  skills: many(skills),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  owner: one(users, {
    fields: [tasks.userId],
    references: [users.id],
  }),
}));

export const goalsRelations = relations(goals, ({ one }) => ({
  owner: one(users, {
    fields: [goals.userId],
    references: [users.id],
  }),
}));

export const skillsRelations = relations(skills, ({ one }) => ({
  owner: one(users, {
    fields: [skills.userId],
    references: [users.id],
  }),
}));
