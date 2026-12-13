export type Role = 'professor' | 'student';

export interface Course {
  id: string;
  code: string;
  name: string;
  professor: string;
  /** When the class meets, e.g. "Tue/Thu 10:00". */
  schedule: string;
}

export interface Account {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  /** For students: their id in the course roster. */
  studentId?: string;
  /** Courses this person teaches or is enrolled in. */
  courseIds: string[];
  /** Seed order for "recently viewed", most recent first. */
  recentCourseIds: string[];
}

export interface Student {
  id: string;
  name: string;
  section: string;
}

export type FileKind = 'pdf' | 'pptx' | 'docx' | 'mp4' | 'zip' | 'other';
export type FileStatus = 'uploaded' | 'uploading' | 'failed';

export interface CourseFile {
  id: string;
  /** Module the file belongs to; null for files attached directly to an announcement. */
  moduleId: string | null;
  name: string;
  size: number;
  kind: FileKind;
  addedAt: string;
  status: FileStatus;
  progress: number;
  /** Progress at which the simulated upload drops the connection (first attempt only). */
  failAt?: number;
  error?: string;
  /** True when the real file bytes are stored in IndexedDB. */
  hasBlob?: boolean;
}

export interface Module {
  id: string;
  courseId: string;
  number: number;
  title: string;
  nextClass: string | null;
  status: 'draft' | 'published';
  createdAt: string;
  publishedAt?: string;
}

export type AnnouncementStatus = 'draft' | 'scheduled' | 'sending' | 'sent';

export interface Announcement {
  id: string;
  courseId: string;
  title: string;
  body: string;
  authorName: string;
  createdAt: string;
  status: AnnouncementStatus;
  scheduledFor?: string;
  sentAt?: string;
  /** Recipients delivered so far while status is 'sending'. */
  delivered: number;
  attachmentIds: string[];
  readBy: string[];
  remindedAt?: string;
  remindedCount?: number;
}

export interface AppState {
  version: number;
  modules: Module[];
  files: CourseFile[];
  announcements: Announcement[];
  /** studentId -> file ids that student has opened. */
  openedFiles: Record<string, string[]>;
}
