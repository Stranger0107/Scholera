import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ACCOUNTS, atClassTime, courseById, createSeedState, DEFAULT_COURSE, STATE_VERSION, STUDENT_COUNT } from '../data/seed';
import { useAuth } from '../auth';
import type { Account, Announcement, AppState, CourseFile, Module } from '../types';
import { kindFromName, uid } from '../lib/format';
import { clearBlobs, deleteBlob, putBlob } from './blobs';

const KEY = 'eduflex:state';
export const MAX_UPLOAD = 500_000_000;
/** How long the professor can undo a publish; the auto-announcement waits this long. */
export const UNDO_MS = 10_000;

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.version === STATE_VERSION) return parsed;
      // v4 -> v5: seeded modules had class times relative to "now" (e.g. 12:52); snap them to 10:00.
      if (parsed.version === 4) {
        const seeded = /^m([1-9]|1[0-4])$/;
        return {
          ...parsed,
          version: STATE_VERSION,
          modules: parsed.modules.map((m) => (seeded.test(m.id) && m.nextClass ? { ...m, nextClass: atClassTime(m.nextClass) } : m)),
        };
      }
    }
  } catch {
    /* fall through to seed */
  }
  return createSeedState();
}

/* ---------- Current course and "recently viewed", per signed-in user ---------- */

const recentKey = (accountId: string) => `eduflex:recent:${accountId}`;

function loadRecent(acc: Account): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(recentKey(acc.id)) ?? 'null') as string[] | null;
    if (saved?.length) {
      // Keep only courses still joined; append any joined course missing from the list.
      const kept = saved.filter((id) => acc.courseIds.includes(id));
      return [...kept, ...acc.recentCourseIds.filter((id) => !kept.includes(id))];
    }
  } catch {
    /* use seed order */
  }
  return acc.recentCourseIds;
}

/** How many courses the switcher lists. */
export const RECENT_LIMIT = 5;

export interface NewAnnouncement {
  title: string;
  body: string;
  attachmentIds: string[];
  mode: 'draft' | 'send' | 'schedule';
  scheduledFor?: string;
}

function useStoreValue() {
  const { user } = useAuth();
  const [state, setState] = useState<AppState>(load);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [recent, setRecent] = useState<{ accountId: string; ids: string[] } | null>(null);
  const account = user ? ACCOUNTS.find((a) => a.id === user.id)! : null;
  // Recompute when the signed-in user changes.
  const recentIds = account ? (recent?.accountId === account.id ? recent.ids : loadRecent(account)) : [DEFAULT_COURSE];
  const courseId = recentIds[0] ?? DEFAULT_COURSE;
  const courseRef = useRef(courseId);
  courseRef.current = courseId;
  const skipSave = useRef(false);

  // Persist every change; pick up changes made in other tabs (e.g. professor tab + student tab).
  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) {
        skipSave.current = true;
        setState(JSON.parse(e.newValue));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Simulated network: upload progress, delivery to 200 inboxes, scheduled sends.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setState((prev) => {
        const now = new Date().toISOString();
        let changed = false;
        const files = prev.files.map((f) => {
          if (f.status !== 'uploading') return f;
          changed = true;
          const inc = Math.min(20, Math.max(1, (1_200_000 / f.size) * 100));
          const progress = Math.min(100, f.progress + inc);
          if (f.failAt !== undefined && progress >= f.failAt) {
            const at = Math.round(f.failAt);
            return { ...f, status: 'failed' as const, progress: at, failAt: undefined, error: `Connection dropped at ${at}%` };
          }
          if (progress >= 100) return { ...f, status: 'uploaded' as const, progress: 100, addedAt: now };
          return { ...f, progress };
        });
        const announcements = prev.announcements.map((a) => {
          if (a.status === 'scheduled' && a.scheduledFor && a.scheduledFor <= now) {
            changed = true;
            return { ...a, status: 'sending' as const, delivered: 0, sentAt: now };
          }
          if (a.status !== 'sending') return a;
          changed = true;
          const delivered = Math.min(STUDENT_COUNT, a.delivered + 8 + Math.floor(Math.random() * 6));
          return delivered >= STUDENT_COUNT
            ? { ...a, status: 'sent' as const, delivered, sentAt: a.sentAt ?? now }
            : { ...a, delivered, sentAt: a.sentAt ?? now };
        });
        return changed ? { ...prev, files, announcements } : prev;
      });
    }, 250);
    return () => clearInterval(timer);
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => setState(fn), []);

  const actions = useMemo(() => {
    const patchAnnouncement = (id: string, patch: Partial<Announcement>) =>
      update((s) => ({ ...s, announcements: s.announcements.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
    const patchFile = (id: string, patch: Partial<CourseFile>) =>
      update((s) => ({ ...s, files: s.files.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));

    return {
      createModule(title: string, nextClass: string | null) {
        const id = uid('m');
        update((s) => {
          const courseId = courseRef.current;
          const number = Math.max(0, ...s.modules.filter((m) => m.courseId === courseId).map((m) => m.number)) + 1;
          const mod: Module = { id, courseId, number, title, nextClass, status: 'draft', createdAt: new Date().toISOString() };
          return { ...s, modules: [...s.modules, mod] };
        });
        return id;
      },
      updateModule(id: string, patch: Partial<Module>) {
        update((s) => ({ ...s, modules: s.modules.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
      },
      deleteModule(id: string) {
        update((s) => {
          s.files.filter((f) => f.moduleId === id && f.hasBlob).forEach((f) => deleteBlob(f.id));
          return { ...s, modules: s.modules.filter((m) => m.id !== id), files: s.files.filter((f) => f.moduleId !== id) };
        });
      },
      /** Reverts a just-published module to draft and withdraws its auto-announcement. */
      undoPublish(id: string, announcementId: string | null) {
        update((s) => ({
          ...s,
          modules: s.modules.map((m) => (m.id === id ? { ...m, status: 'draft' as const, publishedAt: undefined } : m)),
          announcements: s.announcements.filter((a) => a.id !== announcementId),
        }));
      },
      /** Returns the id of the announcement it created, if any. */
      publishModule(id: string, announce: boolean) {
        const announcementId = announce ? uid('an') : null;
        update((s) => {
          const now = new Date().toISOString();
          const mod = s.modules.find((m) => m.id === id);
          if (!mod) return s;
          const ready = s.files.filter((f) => f.moduleId === id && f.status === 'uploaded');
          const announcements = [...s.announcements];
          if (announcementId) {
            const list = ready.map((f) => `• ${f.name}`).join('\n');
            announcements.unshift({
              id: announcementId,
              courseId: mod.courseId,
              title: `Module ${mod.number} is up: ${mod.title}`,
              body: `Hi everyone,\n\nThe material for Module ${mod.number} (${mod.title}) is now on the Modules page:\n\n${list}\n\nPlease look through it before our next class.`,
              authorName: courseById(mod.courseId).professor,
              createdAt: now,
              status: 'scheduled',
              scheduledFor: new Date(Date.now() + UNDO_MS).toISOString(),
              delivered: 0,
              attachmentIds: ready.map((f) => f.id),
              readBy: [],
            });
          }
          return {
            ...s,
            announcements,
            modules: s.modules.map((m) => (m.id === id ? { ...m, status: 'published' as const, publishedAt: now } : m)),
          };
        });
        return announcementId;
      },
      /** Adds real files: bytes go to IndexedDB, then a simulated upload runs. */
      addFiles(moduleId: string | null, list: File[]) {
        const now = new Date().toISOString();
        const created: CourseFile[] = list.map((file) => {
          const id = uid('f');
          const tooBig = file.size > MAX_UPLOAD;
          if (!tooBig) putBlob(id, file).then(() => patchFile(id, { hasBlob: true }));
          return {
            id,
            moduleId,
            name: file.name,
            size: file.size || 1,
            kind: kindFromName(file.name),
            addedAt: now,
            status: tooBig ? 'failed' : 'uploading',
            progress: 0,
            failAt: !tooBig && Math.random() < 0.12 ? 25 + Math.random() * 50 : undefined,
            error: tooBig ? 'Over the 500 MB limit. Upload to the video library instead.' : undefined,
          };
        });
        update((s) => ({ ...s, files: [...s.files, ...created] }));
        return created.map((f) => f.id);
      },
      retryFile(id: string) {
        patchFile(id, { status: 'uploading', error: undefined, failAt: undefined });
      },
      /**
       * Removes a file and returns an undo function. The stored bytes are only
       * deleted once the undo window has passed.
       */
      removeFile(id: string) {
        const before = stateRef.current;
        const file = before.files.find((f) => f.id === id);
        if (!file) return () => {};
        const index = before.files.indexOf(file);
        const attachedTo = before.announcements.filter((a) => a.attachmentIds.includes(id)).map((a) => a.id);
        update((s) => ({
          ...s,
          files: s.files.filter((f) => f.id !== id),
          announcements: s.announcements.map((a) =>
            a.attachmentIds.includes(id) ? { ...a, attachmentIds: a.attachmentIds.filter((x) => x !== id) } : a,
          ),
        }));
        let undone = false;
        const timer = setTimeout(() => {
          if (!undone) deleteBlob(id).catch(() => {});
        }, UNDO_MS + 1000);
        return () => {
          if (undone) return;
          undone = true;
          clearTimeout(timer);
          update((s) => {
            if (s.files.some((f) => f.id === id)) return s;
            const files = [...s.files];
            files.splice(Math.min(index, files.length), 0, file);
            return {
              ...s,
              files,
              announcements: s.announcements.map((a) =>
                attachedTo.includes(a.id) && !a.attachmentIds.includes(id) ? { ...a, attachmentIds: [...a.attachmentIds, id] } : a,
              ),
            };
          });
        };
      },
      createAnnouncement(input: NewAnnouncement) {
        const id = uid('an');
        const now = new Date().toISOString();
        update((s) => {
          const courseId = courseRef.current;
          const a: Announcement = {
            courseId,
            id,
            title: input.title,
            body: input.body,
            authorName: courseById(courseId).professor,
            createdAt: now,
            status: input.mode === 'send' ? 'sending' : input.mode === 'schedule' ? 'scheduled' : 'draft',
            scheduledFor: input.mode === 'schedule' ? input.scheduledFor : undefined,
            sentAt: input.mode === 'send' ? now : undefined,
            delivered: 0,
            attachmentIds: input.attachmentIds,
            readBy: [],
          };
          return { ...s, announcements: [a, ...s.announcements] };
        });
        return id;
      },
      updateAnnouncement: patchAnnouncement,
      sendNow(id: string) {
        patchAnnouncement(id, { status: 'sending', delivered: 0, sentAt: new Date().toISOString(), scheduledFor: undefined });
      },
      schedule(id: string, when: string) {
        patchAnnouncement(id, { status: 'scheduled', scheduledFor: when });
      },
      cancelSchedule(id: string) {
        patchAnnouncement(id, { status: 'draft', scheduledFor: undefined });
      },
      deleteAnnouncement(id: string) {
        update((s) => ({ ...s, announcements: s.announcements.filter((a) => a.id !== id) }));
      },
      remind(id: string, count: number) {
        patchAnnouncement(id, { remindedAt: new Date().toISOString(), remindedCount: count });
      },
      markRead(id: string, studentId: string) {
        update((s) => {
          const a = s.announcements.find((x) => x.id === id);
          if (!a || a.readBy.includes(studentId)) return s;
          return {
            ...s,
            announcements: s.announcements.map((x) => (x.id === id ? { ...x, readBy: [...x.readBy, studentId] } : x)),
          };
        });
      },
      markFileOpened(studentId: string, fileId: string) {
        update((s) => {
          const list = s.openedFiles[studentId] ?? [];
          if (list.includes(fileId)) return s;
          return { ...s, openedFiles: { ...s.openedFiles, [studentId]: [...list, fileId] } };
        });
      },
      reset() {
        clearBlobs().catch(() => {});
        setState(createSeedState());
      },
    };
  }, [update]);

  // Pages only ever see the current course's modules, files and announcements.
  const scoped = useMemo(() => {
    const modules = state.modules.filter((m) => m.courseId === courseId);
    const ids = new Set(modules.map((m) => m.id));
    return {
      ...state,
      modules,
      files: state.files.filter((f) => f.moduleId === null || ids.has(f.moduleId)),
      announcements: state.announcements.filter((a) => a.courseId === courseId),
      course: courseById(courseId),
    };
  }, [state, courseId]);

  const courses = useMemo(() => {
    const joined = recentIds.map(courseById);
    return {
      /** Joined courses, most recently viewed first, capped at RECENT_LIMIT. */
      recent: joined.slice(0, RECENT_LIMIT),
      total: joined.length,
      switchTo(id: string) {
        if (!account || !account.courseIds.includes(id)) return;
        const ids = [id, ...recentIds.filter((x) => x !== id)];
        localStorage.setItem(recentKey(account.id), JSON.stringify(ids));
        setRecent({ accountId: account.id, ids });
      },
    };
  }, [recentIds, account]);

  return { state: scoped, actions, courses };
}

type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

/** Files a student can see: uploaded files in published modules. */
export function visibleToStudents(s: AppState, f: CourseFile) {
  if (f.status !== 'uploaded') return false;
  if (!f.moduleId) return true;
  return s.modules.find((m) => m.id === f.moduleId)?.status === 'published';
}
