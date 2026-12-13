import type { Account, Announcement, AppState, Course, CourseFile, FileKind, Module, Student } from '../types';

/**
 * Demo accounts. These are test credentials for this prototype only.
 *   Professor: anita.rao@scholera.edu / prof123
 *   Student:   aditya.jadhav@scholera.edu / student123
 */
export const COURSES: Course[] = [
  { id: 'cs301', code: 'CS 301', name: 'Data Structures', professor: 'Prof. Anita Rao', schedule: 'Tue/Thu 10:00' },
  { id: 'cs205', code: 'CS 205', name: 'Discrete Mathematics', professor: 'Prof. Anita Rao', schedule: 'Mon/Wed 14:00' },
  { id: 'cs410', code: 'CS 410', name: 'Algorithms Seminar', professor: 'Prof. Anita Rao', schedule: 'Fri 11:00' },
  { id: 'ma201', code: 'MA 201', name: 'Linear Algebra', professor: 'Prof. Meera Iyer', schedule: 'Mon/Wed 09:00' },
  { id: 'cs220', code: 'CS 220', name: 'Computer Networks', professor: 'Prof. Rahul Deshmukh', schedule: 'Tue/Thu 14:00' },
  { id: 'cs350', code: 'CS 350', name: 'Database Systems', professor: 'Prof. Vikram Nair', schedule: 'Mon/Wed 11:00' },
  { id: 'hs110', code: 'HS 110', name: 'Technical Writing', professor: 'Dr. Sara Thomas', schedule: 'Fri 09:00' },
  { id: 'ph101', code: 'PH 101', name: 'Physics for Engineers', professor: 'Prof. Kavita Menon', schedule: 'Tue/Thu 16:00' },
];

export const courseById = (id: string) => COURSES.find((c) => c.id === id) ?? COURSES[0];

/** Only CS 301 has content; the other courses show the empty-course state. */
export const DEFAULT_COURSE = 'cs301';

export const ACCOUNTS: Account[] = [
  {
    id: 'u-prof',
    name: 'Prof. Anita Rao',
    email: 'anita.rao@scholera.edu',
    password: 'prof123',
    role: 'professor',
    courseIds: ['cs301', 'cs205', 'cs410'],
    recentCourseIds: ['cs301', 'cs205', 'cs410'],
  },
  {
    id: 'u-stu',
    name: 'Aditya Jadhav',
    email: 'aditya.jadhav@scholera.edu',
    password: 'student123',
    role: 'student',
    studentId: 's002',
    // Seven courses, so the switcher's "5 most recent" cap is visible.
    courseIds: ['cs301', 'cs205', 'ma201', 'cs220', 'cs350', 'hs110', 'ph101'],
    recentCourseIds: ['cs301', 'cs220', 'ma201', 'cs205', 'cs350', 'hs110', 'ph101'],
  },
];

export const STATE_VERSION = 5;

/** Classes start at 10:00; returns the same day at 10:00 local time. */
export function atClassTime(iso: string) {
  const d = new Date(iso);
  d.setHours(10, 0, 0, 0);
  return d.toISOString();
}

// Deterministic PRNG so the roster and read receipts are stable between resets.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = [
  'Aarav', 'Ananya', 'Arjun', 'Diya', 'Ishaan', 'Kavya', 'Meera', 'Neha', 'Nikhil', 'Pooja',
  'Priya', 'Rahul', 'Riya', 'Rohan', 'Sahil', 'Sanya', 'Shreya', 'Siddharth', 'Sneha', 'Tanvi',
  'Varun', 'Vikram', 'Yash', 'Zoya', 'Omkar', 'Sakshi', 'Tejas', 'Aditi', 'Kunal', 'Mihir',
];
const LAST = [
  'Sharma', 'Patil', 'Kulkarni', 'Deshmukh', 'Iyer', 'Nair', 'Gupta', 'Shah', 'Joshi', 'Mehta',
  'Kapoor', 'Bhosale', 'Shinde', 'Gokhale', 'Reddy', 'Verma', 'Menon', 'Chavan', 'Desai', 'Pillai',
];

/** The 200 enrolled students, in four sections of 50. Generated, never stored. */
export const ROSTER: Student[] = (() => {
  const rand = mulberry32(301);
  const fixed: Student[] = [
    { id: 's001', name: 'Prathmesh Mankar', section: '01' },
    { id: 's002', name: 'Aditya Jadhav', section: '02' },
    { id: 's003', name: 'Harsh Pawar', section: '03' },
  ];
  const list = [...fixed];
  for (let i = 4; i <= 200; i++) {
    const name = `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`;
    list.push({ id: `s${String(i).padStart(3, '0')}`, name, section: String(((i - 1) % 4) + 1).padStart(2, '0') });
  }
  return list;
})();

export const STUDENT_COUNT = ROSTER.length;

const DAY = 86_400_000;
const HOUR = 3_600_000;

function nextTuesdayTen(now: Date) {
  const d = new Date(now);
  const add = (2 - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + add);
  d.setHours(10, 0, 0, 0);
  return d;
}

const MODULE_TITLES: [string, number][] = [
  ['Course intro and tooling', 8],
  ['Complexity and Big-O', 10],
  ['Arrays and dynamic arrays', 9],
  ['Linked lists', 10],
  ['Stacks and queues', 9],
  ['Sorting', 10],
  ['Recursion and stacks', 7],
  ['Tree traversals', 6],
  ['Binary search trees', 8],
  ['Balanced search trees', 6],
  ['Heaps and priority queues', 7],
  ['Hash tables', 10],
  ['Graphs and representations', 8],
  ['Graph traversal', 9],
];

const FILE_TEMPLATES: [string, FileKind, number][] = [
  ['Module {n} slides.pdf', 'pdf', 2_400_000],
  ['Module {n} reading.pdf', 'pdf', 1_200_000],
  ['Lab {n} handout.pdf', 'pdf', 860_000],
  ['Lecture {n} recording.mp4', 'mp4', 184_000_000],
  ['Lab {n} starter code.zip', 'zip', 340_000],
  ['Problem set {n}.pdf', 'pdf', 420_000],
  ['Module {n} lecture deck.pptx', 'pptx', 5_600_000],
  ['Problem set {n} solutions.pdf', 'pdf', 510_000],
  ['Week {n} worked examples.pdf', 'pdf', 780_000],
  ['Module {n} notes.docx', 'docx', 96_000],
];

function pickReaders(exclude: Set<string>, count: number, seed: number) {
  const rand = mulberry32(seed);
  const pool = ROSTER.map((s) => s.id).filter((id) => !exclude.has(id));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export function createSeedState(): AppState {
  const now = new Date();
  const t = now.getTime();
  const iso = (ms: number) => new Date(ms).toISOString();
  const nextClass = nextTuesdayTen(now);

  const modules: Module[] = [];
  const files: CourseFile[] = [];

  MODULE_TITLES.forEach(([title, fileCount], i) => {
    const n = i + 1;
    const publishedAt = t - (14 - n) * 7 * DAY - 5 * DAY;
    const id = `m${n}`;
    modules.push({
      id,
      courseId: DEFAULT_COURSE,
      number: n,
      title,
      nextClass: atClassTime(iso(publishedAt + 2 * DAY)),
      status: 'published',
      createdAt: iso(publishedAt - DAY),
      publishedAt: iso(publishedAt),
    });
    for (let f = 0; f < fileCount; f++) {
      const [name, kind, size] = FILE_TEMPLATES[f];
      files.push({
        id: `f${n}-${f + 1}`,
        moduleId: id,
        name: name.replace('{n}', String(n)),
        kind,
        size: Math.round(size * (0.7 + ((n * 7 + f * 13) % 10) / 15)),
        addedAt: iso(publishedAt - (fileCount - f) * HOUR),
        status: 'uploaded',
        progress: 100,
      });
    }
  });

  // Week 15: the professor is uploading the night before class.
  modules.push({
    id: 'm15',
    courseId: DEFAULT_COURSE,
    number: 15,
    title: 'Shortest paths',
    nextClass: nextClass.toISOString(),
    status: 'draft',
    createdAt: iso(t - 3 * HOUR),
  });
  files.push(
    { id: 'f15-1', moduleId: 'm15', name: 'Module 15 slides.pdf', kind: 'pdf', size: 2_400_000, addedAt: iso(t - 2 * HOUR), status: 'uploaded', progress: 100 },
    { id: 'f15-2', moduleId: 'm15', name: 'Lab 15 handout.pdf', kind: 'pdf', size: 8_600_000, addedAt: iso(t - 5 * 60_000), status: 'uploading', progress: 64 },
    { id: 'f15-3', moduleId: 'm15', name: 'Module 15 reading.pdf', kind: 'pdf', size: 1_200_000, addedAt: iso(t - 20 * 60_000), status: 'failed', progress: 38, error: 'Connection dropped at 38%' },
  );

  // Files attached directly to announcements.
  files.push(
    { id: 'a-notes', moduleId: null, name: 'Shortest paths notes.pdf', kind: 'pdf', size: 1_100_000, addedAt: iso(t - 2 * DAY), status: 'uploaded', progress: 100 },
    { id: 'a-practice', moduleId: null, name: 'Module 15 practice.pdf', kind: 'pdf', size: 640_000, addedAt: iso(t - 2 * DAY), status: 'uploaded', progress: 100 },
  );

  const demo = 's002';
  const notSeenFixed = new Set(['s001', 's002', 's003']);

  const announcements: Announcement[] = [
    {
      courseId: DEFAULT_COURSE,
      id: 'an-lab',
      title: 'Module 15 lab logistics',
      body: 'Room and equipment notes for next week.\n\nThe lab moves to Room 204 (Computer Centre). Bring your laptop charged; there are only 20 power outlets.',
      authorName: 'Prof. Anita Rao',
      createdAt: iso(t - HOUR),
      status: 'draft',
      delivered: 0,
      attachmentIds: [],
      readBy: [],
    },
    {
      courseId: DEFAULT_COURSE,
      id: 'an-p2',
      title: 'Project 2 deadline reminder',
      body: 'A quick reminder before the Friday deadline.\n\nSubmissions close Friday at 11:59 PM. Late submissions lose 10% per day.',
      authorName: 'Prof. Anita Rao',
      createdAt: iso(t - 10 * 60_000),
      status: 'sending',
      delivered: 168,
      attachmentIds: [],
      readBy: [],
    },
    {
      courseId: DEFAULT_COURSE,
      id: 'an-m15',
      title: 'Module 15 prep: Shortest paths',
      body:
        "Hi everyone,\n\nOn Tuesday at 10:00, we'll compare Dijkstra's algorithm and Bellman-Ford. Please read the notes before class and bring a question about when each algorithm works.\n\nThe practice sheet is optional. We'll go over the first problem together in lab.",
      authorName: 'Prof. Anita Rao',
      createdAt: iso(t - 2 * DAY - HOUR),
      status: 'sent',
      sentAt: iso(t - 2 * DAY),
      delivered: STUDENT_COUNT,
      attachmentIds: ['a-notes', 'a-practice'],
      readBy: pickReaders(notSeenFixed, 142, 11),
    },
    {
      courseId: DEFAULT_COURSE,
      id: 'an-oh',
      title: 'Office hours moved to Thu',
      body: "This week's office hours will be held on Thursday, 2–4 PM in Room 311 instead of Wednesday.",
      authorName: 'Prof. Anita Rao',
      createdAt: iso(t - 4 * DAY),
      status: 'sent',
      sentAt: iso(t - 4 * DAY),
      delivered: STUDENT_COUNT,
      attachmentIds: [],
      readBy: pickReaders(new Set([demo]), 181, 12),
    },
    {
      courseId: DEFAULT_COURSE,
      id: 'an-rubric',
      title: 'Project 2 rubric is available',
      body: 'Review the grading criteria before submitting. The rubric is in Module 13.',
      authorName: 'Prof. Anita Rao',
      createdAt: iso(t - 6 * DAY),
      status: 'sent',
      sentAt: iso(t - 6 * DAY),
      delivered: STUDENT_COUNT,
      attachmentIds: [],
      readBy: pickReaders(new Set([demo]), 176, 13),
    },
    {
      courseId: DEFAULT_COURSE,
      id: 'an-m14',
      title: 'Module 14: Graph traversal',
      body: 'Slides and practice problems are posted. Start with the BFS worked example before Tuesday.',
      authorName: 'Prof. Anita Rao',
      createdAt: iso(t - 8 * DAY),
      status: 'sent',
      sentAt: iso(t - 8 * DAY),
      delivered: STUDENT_COUNT,
      attachmentIds: [],
      readBy: [demo, ...pickReaders(new Set([demo]), 189, 14)],
    },
    {
      courseId: DEFAULT_COURSE,
      id: 'an-mid',
      title: 'Midterm feedback is ready',
      body: 'Review your feedback in Grades. Regrade requests are open for one week.',
      authorName: 'Prof. Anita Rao',
      createdAt: iso(t - 14 * DAY),
      status: 'sent',
      sentAt: iso(t - 14 * DAY),
      delivered: STUDENT_COUNT,
      attachmentIds: [],
      readBy: [demo, ...pickReaders(new Set([demo]), 195, 15)],
    },
  ];

  // The demo student has already opened every file up to Module 13.
  const opened = files.filter((f) => f.moduleId && Number(f.moduleId.slice(1)) <= 13).map((f) => f.id);

  return {
    version: STATE_VERSION,
    modules,
    files,
    announcements,
    openedFiles: { [demo]: opened },
  };
}
