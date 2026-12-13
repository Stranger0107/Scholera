import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  Calendar, Check, ChevronDown, ChevronRight, CircleAlert, Download, ExternalLink, Pencil, Pin, Plus, RefreshCw, Search, Send, Trash2, Upload,
} from 'lucide-react';
import Layout from '../components/Layout';
import { Badge, FileIcon, Modal, Progress, useToast } from '../components/ui';
import { useUser } from '../auth';
import { UNDO_MS, useStore, visibleToStudents } from '../store/store';
import { STUDENT_COUNT } from '../data/seed';
import { fileMeta, fmtClass, fmtDate, toDateInput, toTimeInput } from '../lib/format';
import { openFile } from '../lib/openFile';
import type { AppState, CourseFile, Module } from '../types';
import { useUnreadCount } from './Announcements';

export default function ModulesPage() {
  const user = useUser();
  const unread = useUnreadCount();
  return (
    <Layout page="Modules" unread={unread}>
      {user.role === 'professor' ? <ProfessorModules /> : <StudentModules studentId={user.studentId!} />}
    </Layout>
  );
}

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

const WEEK = 7 * 86_400_000;

function searchFiles(state: AppState, files: CourseFile[], q: string) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const byId = new Map(state.modules.map((m) => [m.id, m]));
  return files
    .filter((f) => f.moduleId)
    .map((f) => ({ f, m: byId.get(f.moduleId!)! }))
    .filter(({ f, m }) => {
      const hay = `${f.name} ${f.kind} module ${m.number} ${m.title}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    })
    .sort((a, b) => b.m.number - a.m.number);
}

function Highlight({ text, q }: { text: string; q: string }) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return (
    <>
      {text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}
    </>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange(v: string): void; placeholder: string }) {
  return (
    <label className="search">
      <Search size={16} />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label="Search files" />
    </label>
  );
}

function SearchResults({ results, q, onOpen, isNew }: {
  results: { f: CourseFile; m: Module }[];
  q: string;
  onOpen(f: CourseFile): void;
  isNew?: (f: CourseFile) => boolean;
}) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>Search results</h2>
        <span className="muted small">
          {results.length} {results.length === 1 ? 'file' : 'files'}
        </span>
      </div>
      {results.length === 0 ? (
        <div className="empty small-empty">
          No files match “{q}”. Try a module number or a file type, like “lab 12” or “mp4”.
        </div>
      ) : (
        <ul className="file-list flush">
          {results.slice(0, 60).map(({ f, m }) => (
            <li key={f.id} className="file-row clickable" onClick={() => onOpen(f)}>
              <FileIcon kind={f.kind} />
              <div className="file-main">
                <div className="file-name">
                  <Highlight text={f.name} q={q} />
                </div>
                <div className="file-meta">
                  Module {m.number} · <Highlight text={m.title} q={q} /> · {fileMeta(f)}
                </div>
              </div>
              {isNew?.(f) && <Badge tone="new">New</Badge>}
              {f.status === 'failed' && <Badge tone="bad">Failed</Badge>}
              {m.status === 'draft' && <Badge tone="draft">Draft</Badge>}
              <Download size={16} className="muted" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EarlierModules({ modules, filesOf, onOpen, isNew, initial, editable }: {
  modules: Module[];
  filesOf(m: Module): CourseFile[];
  onOpen(f: CourseFile): void;
  isNew?: (f: CourseFile) => boolean;
  initial: number;
  /** Professor view: add, retry and remove files in older modules. */
  editable?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  if (!modules.length) return null;
  const shown = all ? modules : modules.slice(0, initial);
  return (
    <section className="earlier">
      <div className="section-head">
        <h2>Earlier modules</h2>
        <span className="muted small hide-phone">{modules.length} earlier modules</span>
      </div>
      <ul className="card module-list">
        {shown.map((m) => {
          const files = filesOf(m);
          const newCount = isNew ? files.filter(isNew).length : 0;
          const expanded = open === m.id;
          return (
            <li key={m.id}>
              <button className="module-row" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : m.id)}>
                {expanded ? <ChevronDown size={16} className="muted" /> : <ChevronRight size={16} className="muted" />}
                <strong>Module {m.number}</strong>
                <span className="muted ellipsis">{m.title}</span>
                {m.status === 'draft' && <Badge tone="draft">Draft</Badge>}
                {newCount > 0 && <Badge tone="new">{newCount} new</Badge>}
                <span className="muted small push">{files.length} files</span>
              </button>
              {expanded && editable && (
                <div className="nested-edit">
                  {files.length > 0 && (
                    <ul className="file-list">
                      {files.map((f) => (
                        <ProfFileRow key={f.id} f={f} live={m.status === 'published'} quiet />
                      ))}
                    </ul>
                  )}
                  <FileDrop moduleId={m.id} compact />
                  <p className="muted small">
                    {m.status === 'published'
                      ? 'Students see new files here as soon as they finish uploading.'
                      : 'This module is a draft — students can’t see it yet.'}
                  </p>
                </div>
              )}
              {expanded && !editable && (
                <ul className="file-list nested">
                  {files.length === 0 && <li className="muted small pad">No files in this module.</li>}
                  {files.map((f) => (
                    <li key={f.id} className="file-row clickable" onClick={() => onOpen(f)}>
                      <FileIcon kind={f.kind} />
                      <div className="file-main">
                        <div className="file-name">{f.name}</div>
                        <div className="file-meta">{fileMeta(f)}</div>
                      </div>
                      {isNew?.(f) && <Badge tone="new">New</Badge>}
                      <Download size={16} className="muted" />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {modules.length > initial && (
        <button className="link-btn teal" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${modules.length} earlier modules`} <ChevronDown size={14} className={all ? 'flip' : ''} />
        </button>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Professor                                                           */
/* ------------------------------------------------------------------ */

function ProfessorModules() {
  const { state, actions } = useStore();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Module | 'new' | null>(null);

  const modules = useMemo(() => [...state.modules].sort((a, b) => b.number - a.number), [state.modules]);
  const moduleFiles = state.files.filter((f) => f.moduleId);
  const current = modules[0];
  const filesOf = (m: Module) => state.files.filter((f) => f.moduleId === m.id);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Modules</h1>
          <p className="muted">
            {modules.length} modules · {moduleFiles.filter((f) => f.status === 'uploaded').length} files
          </p>
        </div>
        <div className="head-actions">
          <SearchBox value={q} onChange={setQ} placeholder="Search all files" />
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Plus size={16} /> New module
          </button>
        </div>
      </div>

      {q.trim() ? (
        <SearchResults results={searchFiles(state, moduleFiles, q)} q={q} onOpen={openFile} />
      ) : !current ? (
        <section className="card empty">
          <Pin size={28} className="muted" />
          <h2>No modules yet</h2>
          <p className="muted">
            Create Module 1, drop in your slides and readings, and publish when it’s ready. Students won’t see anything until you publish.
          </p>
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Plus size={16} /> Create Module 1
          </button>
        </section>
      ) : (
        <>
          <CurrentModule
            module={current}
            files={filesOf(current)}
            onEdit={() => setEditing(current)}
          />
          <EarlierModules modules={modules.slice(1)} filesOf={filesOf} onOpen={openFile} initial={8} editable />
        </>
      )}

      {editing && (
        <ModuleDialog
          module={editing === 'new' ? null : editing}
          nextNumber={(current?.number ?? 0) + 1}
          onClose={() => setEditing(null)}
          onSave={(title, nextClass) => {
            if (editing === 'new') {
              actions.createModule(title, nextClass);
              toast(`Module ${(current?.number ?? 0) + 1} created as a draft`);
            } else {
              actions.updateModule(editing.id, { title, nextClass });
            }
            setEditing(null);
          }}
          onDelete={
            editing !== 'new' && editing.status === 'draft'
              ? () => {
                  actions.deleteModule(editing.id);
                  setEditing(null);
                  toast(`Module ${editing.number} deleted`);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function CurrentModule({ module: m, files, onEdit }: {
  module: Module;
  files: CourseFile[];
  onEdit(): void;
}) {
  const { actions } = useStore();
  const toast = useToast();
  const [announce, setAnnounce] = useState(true);

  const uploading = files.filter((f) => f.status === 'uploading').length;
  const failed = files.filter((f) => f.status === 'failed').length;
  const ready = files.filter((f) => f.status === 'uploaded').length;

  return (
    <section className="card current">
      <div className="current-head">
        <span className="pin-box">
          <Pin size={18} />
        </span>
        <div className="grow">
          <h2 className="module-title">
            Module {m.number} <span className="muted thin">{m.title}</span>
            <button className="icon-btn sm" onClick={onEdit} aria-label="Edit module">
              <Pencil size={14} />
            </button>
          </h2>
          <div className="muted small with-icon">
            <Calendar size={14} />
            {m.nextClass ? `Next class ${fmtClass(m.nextClass)}` : 'No class date set'}
          </div>
        </div>
        {m.status === 'draft' ? <Badge tone="draft">Draft · students can’t see this yet</Badge> : <Badge tone="ok">Published</Badge>}
      </div>

      {files.length > 0 && (
        <ul className="file-list">
          {files.map((f) => (
            <ProfFileRow key={f.id} f={f} live={m.status === 'published'} />
          ))}
        </ul>
      )}

      <FileDrop moduleId={m.id} />

      {m.status === 'draft' ? (
        <div className="current-foot">
          <label className="check">
            <input type="checkbox" checked={announce} onChange={(e) => setAnnounce(e.target.checked)} />
            Also send announcement
          </label>
          <div className="foot-right">
            {failed > 0 && uploading === 0 && (
              <span className="small warn-text">
                {failed} failed {failed === 1 ? 'file' : 'files'} won’t be published
              </span>
            )}
            <button
              className="btn btn-primary"
              disabled={uploading > 0 || ready === 0}
              onClick={() => {
                const announcementId = actions.publishModule(m.id, announce);
                toast(`Module ${m.number} published to ${STUDENT_COUNT} students${announce ? '. Announcement goes out in 10 seconds.' : ''}`, {
                  duration: UNDO_MS,
                  action: {
                    label: 'Undo',
                    onClick: () => {
                      actions.undoPublish(m.id, announcementId);
                      toast(`Module ${m.number} is a draft again${announce ? '. No announcement was sent.' : ''}`);
                    },
                  },
                });
              }}
            >
              <Send size={15} />
              {uploading > 0
                ? `Waiting for ${uploading} ${uploading === 1 ? 'upload' : 'uploads'}…`
                : ready === 0
                  ? 'Add files to publish'
                  : `Publish to ${STUDENT_COUNT} students`}
            </button>
          </div>
        </div>
      ) : (
        <div className="current-foot">
          <span className="muted small with-icon">
            <Check size={14} /> Published {fmtDate(m.publishedAt!)} · visible to {STUDENT_COUNT} students. New files go live as soon as they finish uploading.
          </span>
        </div>
      )}
    </section>
  );
}

/** Drag-and-drop or browse to add files to a module. */
function FileDrop({ moduleId, compact }: { moduleId: string; compact?: boolean }) {
  const { actions } = useStore();
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const add = (list: FileList | null) => {
    if (list?.length) actions.addFiles(moduleId, Array.from(list));
  };
  return (
    <div
      className={`dropzone${compact ? ' compact' : ''}${drag ? ' over' : ''}`}
      onDragOver={(e: DragEvent) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e: DragEvent) => {
        e.preventDefault();
        setDrag(false);
        add(e.dataTransfer.files);
      }}
    >
      <Upload size={16} />
      <span>
        Drop files here or{' '}
        <button className="link-btn teal inline" onClick={() => input.current?.click()}>
          browse files
        </button>
      </span>
      <input ref={input} type="file" multiple hidden onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
    </div>
  );
}

function ProfFileRow({ f, live, quiet }: { f: CourseFile; live: boolean; quiet?: boolean }) {
  const { actions } = useStore();
  const toast = useToast();
  const permanent = f.error?.includes('limit');
  const remove = () => {
    const undo = actions.removeFile(f.id);
    toast(`Removed ${f.name}${live && f.status === 'uploaded' ? ' — students can no longer see it' : ''}`, {
      duration: UNDO_MS,
      action: { label: 'Undo', onClick: undo },
    });
  };
  return (
    <li className={`file-row${f.status === 'failed' ? ' failed' : ''}`}>
      <FileIcon kind={f.kind} />
      <div className="file-main">
        <div className="file-name">{f.name}</div>
        <div className={`file-meta${f.status === 'failed' ? ' error' : ''}`}>
          {f.status === 'failed' ? f.error : fileMeta(f)}
        </div>
      </div>
      <div className="file-status">
        {f.status === 'uploaded' && (
          <>
            {!quiet && (
              <Badge tone="ok">
                <Check size={12} /> Uploaded
              </Badge>
            )}
            <button className="icon-btn sm" onClick={() => openFile(f)} aria-label={`Open ${f.name}`}>
              <ExternalLink size={14} />
            </button>
          </>
        )}
        {f.status === 'uploading' && (
          <div className="uploading">
            <div className="uploading-label">
              <span>Uploading</span>
              <span>{Math.floor(f.progress)}%</span>
            </div>
            <Progress value={f.progress} />
          </div>
        )}
        {f.status === 'failed' && (
          <>
            <Badge tone="bad">
              <CircleAlert size={12} /> Failed
            </Badge>
            {!permanent && (
              <button className="btn btn-outline-bad btn-sm" onClick={() => actions.retryFile(f.id)}>
                <RefreshCw size={13} /> Retry
              </button>
            )}
          </>
        )}
        {f.status !== 'uploading' && (
          <button className="icon-btn sm danger" onClick={remove} aria-label={`Remove ${f.name}`}>
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </li>
  );
}

function ModuleDialog({ module, nextNumber, onClose, onSave, onDelete }: {
  module: Module | null;
  nextNumber: number;
  onClose(): void;
  onSave(title: string, nextClass: string | null): void;
  onDelete?: () => void;
}) {
  const initial = module?.nextClass ? new Date(module.nextClass) : null;
  const [title, setTitle] = useState(module?.title ?? '');
  const [date, setDate] = useState(initial ? toDateInput(initial) : '');
  const [time, setTime] = useState(initial ? toTimeInput(initial) : '10:00');
  const save = () => {
    if (!title.trim()) return;
    onSave(title.trim(), date ? new Date(`${date}T${time || '10:00'}`).toISOString() : null);
  };
  return (
    <Modal
      title={module ? `Edit Module ${module.number}` : `New module · Module ${nextNumber}`}
      onClose={onClose}
      footer={
        <>
          {onDelete && (
            <button className="btn btn-ghost danger push-left" onClick={onDelete}>
              <Trash2 size={15} /> Delete draft
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={!title.trim()}>
            {module ? 'Save' : 'Create draft'}
          </button>
        </>
      }
    >
      <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
        <label>
          Topic
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Minimum spanning trees" />
        </label>
        <div className="form-row">
          <label>
            Next class
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Time
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
        {!module && <p className="muted small">The module starts as a draft. Students see it only after you publish.</p>}
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Student                                                             */
/* ------------------------------------------------------------------ */

function StudentModules({ studentId }: { studentId: string }) {
  const { state, actions } = useStore();
  const [q, setQ] = useState('');

  const visible = state.files.filter((f) => f.moduleId && visibleToStudents(state, f));
  const published = [...state.modules].filter((m) => m.status === 'published').sort((a, b) => b.number - a.number);
  const latest = published[0];
  const opened = new Set(state.openedFiles[studentId] ?? []);
  const filesOf = (m: Module) => visible.filter((f) => f.moduleId === m.id);
  const isNew = (f: CourseFile) => !opened.has(f.id) && Date.now() - new Date(f.addedAt).getTime() < WEEK;
  const open = (f: CourseFile) => {
    actions.markFileOpened(studentId, f.id);
    openFile(f);
  };

  const upcoming = latest?.nextClass && new Date(latest.nextClass).getTime() > Date.now() - 2 * 3_600_000;
  const latestFiles = latest ? filesOf(latest) : [];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="muted small show-phone">
            {state.course.code} · {state.course.name}
          </p>
          <h1>Modules</h1>
          <p className="muted hide-phone">
            {published.length} modules · {visible.length} files
          </p>
        </div>
        <div className="head-actions">
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${visible.length} files`} />
        </div>
      </div>

      {q.trim() ? (
        <SearchResults results={searchFiles(state, visible, q)} q={q} onOpen={open} isNew={isNew} />
      ) : !latest ? (
        <section className="card empty">
          <Pin size={28} className="muted" />
          <h2>Nothing here yet</h2>
          <p className="muted">{state.course.professor} hasn’t published any modules. You’ll get an announcement when the first one is up.</p>
        </section>
      ) : (
        <>
          <section className="card next-class">
            <div className="next-head">
              <Calendar size={18} />
              <div>
                <strong>
                  {upcoming ? 'Next class' : 'Latest'} · Module {latest.number}
                </strong>
                <div className="small">
                  {latest.nextClass ? `${fmtClass(latest.nextClass)} · ` : ''}
                  {latest.title} · {latestFiles.length} files
                </div>
              </div>
            </div>
            <ul className="file-list">
              {latestFiles.map((f) => (
                <li key={f.id} className="file-row clickable" onClick={() => open(f)}>
                  <FileIcon kind={f.kind} />
                  <div className="file-main">
                    <div className="file-name">{f.name}</div>
                    <div className="file-meta">{fileMeta(f)}</div>
                  </div>
                  {isNew(f) && <Badge tone="new">New</Badge>}
                  <span className="icon-btn sm" aria-hidden>
                    <Download size={16} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <EarlierModules modules={published.slice(1)} filesOf={filesOf} onOpen={open} isNew={isNew} initial={6} />
        </>
      )}
    </div>
  );
}
