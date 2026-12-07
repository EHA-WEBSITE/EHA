import {pgTable, text, integer, index} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  username: text('username').unique(),
  name: text('name').notNull(),
  bio: text('bio'),
  specialty: text('specialty'),
  avatarUrl: text('avatar_url'),
  role: text('role').notNull().default('user'),
  passwordHash: text('password_hash').notNull(),
  passcodeEnc: text('passcode_enc'),
  recoveryCodeHash: text('recovery_code_hash'),
  subscriptionMonths: integer('subscription_months'),
  subscriptionStartedAt: text('subscription_started_at'),
  subscriptionExpiresAt: text('subscription_expires_at'),
  isActive: integer('is_active').notNull().default(1),
  deletedAt: text('deleted_at'),
  approvalStatus: text('approval_status').notNull().default('approved'),
  allowedSections: text('allowed_sections'),
  allowHideBranding: integer('allow_hide_branding').notNull().default(0),
  lastActiveAt: text('last_active_at'),
  createdAt: text('created_at').notNull(),
});

export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const userActivityLogs = pgTable(
  'user_activity_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    actionKey: text('action_key').notNull(),
    actionLabel: text('action_label').notNull(),
    detail: text('detail'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_activity_user_time').on(table.userId, table.createdAt)]
);

export const ehaDItems = pgTable(
  'eha_d_items',
  {
    id: text('id').primaryKey(),
    departmentId: text('department_id').notNull(),
    title: text('title').notNull(),
    originalName: text('original_name').notNull(),
    mimeType: text('mime_type').notNull(),
    kind: text('kind').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storedFilename: text('stored_filename').notNull(),
    uploadedByEmail: text('uploaded_by_email').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_eha_d_dept').on(table.departmentId, table.createdAt)]
);

export const sharedLectures = pgTable(
  'shared_lectures',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    subject: text('subject').notNull(),
    description: text('description'),
    originalName: text('original_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storedFilename: text('stored_filename').notNull(),
    uploaderId: text('uploader_id').notNull(),
    uploaderName: text('uploader_name').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_shared_lectures_time').on(table.createdAt)]
);

export const studyTasks = pgTable(
  'study_tasks',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    title: text('title').notNull(),
    subject: text('subject'),
    dueDate: text('due_date'),
    priority: text('priority').notNull().default('medium'),
    completed: integer('completed').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_study_tasks_user').on(table.userId, table.createdAt)]
);

export const studySchedule = pgTable(
  'study_schedule',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    dayOfWeek: text('day_of_week').notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    title: text('title').notNull(),
    subject: text('subject'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_study_schedule_user').on(table.userId, table.dayOfWeek, table.startTime)]
);

export const studyPomodoroStats = pgTable('study_pomodoro_stats', {
  userId: text('user_id').primaryKey(),
  sessionsCount: integer('sessions_count').notNull().default(0),
  totalMinutes: integer('total_minutes').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
});

export const quranProgress = pgTable(
  'quran_progress',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    surahNumber: integer('surah_number').notNull(),
    surahName: text('surah_name').notNull(),
    totalAyahs: integer('total_ayahs').notNull(),
    memorizedAyahs: integer('memorized_ayahs').notNull().default(0),
    status: text('status').notNull().default('memorizing'),
    reviewDay: text('review_day'),
    lastReviewedAt: text('last_reviewed_at'),
    notes: text('notes'),
  },
  (table) => [index('idx_quran_user').on(table.userId, table.surahNumber)]
);

export const customAdhkar = pgTable(
  'custom_adhkar',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    title: text('title').notNull(),
    arabicText: text('arabic_text').notNull(),
    category: text('category').notNull().default('custom'),
    targetCount: integer('target_count').notNull().default(33),
    currentCount: integer('current_count').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_adhkar_user').on(table.userId, table.createdAt)]
);

export const meetingRooms = pgTable('meeting_rooms', {
  code: text('code').primaryKey(),
  title: text('title').notNull(),
  hostUserId: text('host_user_id').notNull(),
  createdAt: text('created_at').notNull(),
});

export const meetingMessages = pgTable(
  'meeting_messages',
  {
    id: text('id').primaryKey(),
    roomCode: text('room_code').notNull(),
    userId: text('user_id').notNull(),
    senderName: text('sender_name').notNull(),
    senderUsername: text('sender_username'),
    content: text('content').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_meeting_msgs_room').on(table.roomCode, table.createdAt)]
);

export const studyScheduleImages = pgTable('study_schedule_images', {
  userId: text('user_id').primaryKey(),
  storedFilename: text('stored_filename').notNull(),
  originalName: text('original_name').notNull(),
  mimeType: text('mime_type').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const backgroundJobs = pgTable(
  'background_jobs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    toolKey: text('tool_key').notNull(),
    title: text('title').notNull(),
    status: text('status').notNull(),
    progress: integer('progress').notNull().default(0),
    progressLabel: text('progress_label'),
    partialJson: text('partial_json'),
    resultJson: text('result_json'),
    errorMessage: text('error_message'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_jobs_user_time').on(table.userId, table.createdAt)]
);

export const customFeatures = pgTable('custom_features', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  description: text('description').notNull(),
  sectionUrl: text('section_url').notNull(),
  iconName: text('icon_name').notNull().default('Sparkles'),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
});

export const quranBookmarks = pgTable('quran_bookmarks', {
  userId: text('user_id').primaryKey(),
  pageNumber: integer('page_number').notNull().default(1),
  surahNumber: integer('surah_number'),
  surahName: text('surah_name'),
  ayahNumber: integer('ayah_number'),
  note: text('note'),
  updatedAt: text('updated_at').notNull(),
});
