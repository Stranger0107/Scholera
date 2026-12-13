import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Bell, Check, Clock, ExternalLink, Eye, Megaphone, Paperclip, Pencil, Plus, Send, Trash2, Upload, X,
} from 'lucide-react';
import Layout from '../components/Layout';
import { Badge, FileIcon, Modal, Progress, useMedia, useToast } from '../components/ui';
import { useUser } from '../auth';
import { useStore, visibleToStudents } from '../store/store';
import { ROSTER, STUDENT_COUNT } from '../data/seed';
import { fileMeta, fmtDate, fmtDateTime, timeAgo, toDateInput, toTimeInput } from '../lib/format';
import { openFile } from '../lib/openFile';
import type { Announcement, AppState, CourseFile } from '../types';

const rosterIndex = new Map(ROSTER.map((s, i) => [s.id, i]));

/** Announcements that have reached this student's inbox. */
function inboxFor(state: AppState, studentId: string) {
  const idx = rosterIndex.get(studentId) ?? 0;
  return state.announcements
    .filter((a) => a.status === 'sent' || (a.status === 'sending' && a.delivered > idx))
    .sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''));
}

export function useUnreadCount() {
  const user = useUser();
  const { state } = useStore();
  if (user.role !== 'student') return 0;
  return inboxFor(state, user.studentId!).filter((a) => !a.readBy.includes(user.studentId!)).length;
}

export default function AnnouncementsPage() {
  const user = useUser();
  const unread = useUnreadCount();
  return (
    <Layout page="Announcements" unread={unread}>
      {user.role === 'professor' ? <ProfessorAnnouncements /> : <StudentAnnouncements studentId={user.studentId!} />}
    </Layout>
  );
}

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

const excerpt = (body: string) => body.replace(/^Hi everyone,\s*/i, '').split('\n').find((l) => l.trim()) ?? '';

function useSelection(ids: string[], autoSelect: boolean) {
  const [params, setParams] = useSearchParams();
  const raw = params.get('id');
  const selected = raw && ids.includes(raw) ? raw : autoSelect ? (ids[0] ?? null) : null;
  const select = (id: string | null) => setParams(id ? { id } : {}, { replace: !id });
  return [selected, select] as const;
}

function Body({ text }: { text: string }) {
  return (
    <div className="post-body">
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i}>
          {p.split('\n').map((line, j) => (
            <span key={j}>
              {j > 0 && <br />}
              {line}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}

function Attachments({ files, onOpen }: { files: CourseFile[]; onOpen(f: CourseFile): void }) {
  if (!files.length) return null;
  return (
    <div className="attachments">
      <div className="label-row">
        <Paperclip size={14} /> Attachments ({files.length})
      </div>
      <div className="attach-grid">
        {files.map((f) => (
          <div key={f.id} className="attach">
            <FileIcon kind={f.kind} />
            <div className="file-main">
              <div className="file-name">{f.name}</div>
              <div className="file-meta">{fileMeta(f)}</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => onOpen(f)}>
              <ExternalLink size={13} /> Open
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange(v: T): void; options: { v: T; label: string }[] }) {
  return (
    <div className="pills" role="tablist">
      {options.map((o) => (
        <button key={o.v} role="tab" aria-selected={value === o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Professor                                                           */
/* ------------------------------------------------------------------ */

type ProfFilter = 'all' | 'drafts' | 'sent';

function statusOrder(a: Announcement) {
  return a.status === 'sent' ? a.sentAt ?? a.createdAt : a.status === 'sending' ? '9' + a.createdAt : a.createdAt;
}

function ProfessorAnnouncements() {
  const { state } = useStore();
  const isPhone = useMedia('(max-width: 767px)');
  const [filter, setFilter] = useState<ProfFilter>('all');
  const [composer, setComposer] = useState<Announcement | 'new' | null>(null);

  const posts = useMemo(
    () => [...state.announcements].sort((a, b) => statusOrder(b).localeCompare(statusOrder(a))),
    [state.announcements],
  );
  const shown = posts.filter((a) =>
    filter === 'all' ? true : filter === 'sent' ? a.status === 'sent' || a.status === 'sending' : a.status === 'draft' || a.status === 'scheduled',
  );
  const [selectedId, select] = useSelection(shown.map((a) => a.id), !isPhone);
  const selected = posts.find((a) => a.id === selectedId) ?? null;

  return (
    <div className="page">
      <div className={`page-head${isPhone && selected ? ' hide-phone' : ''}`}>
        <div>
          <h1>Announcements</h1>
          <p className="muted">Post course updates and see who’s read them.</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-primary" onClick={() => setComposer('new')}>
            <Plus size={16} /> New announcement
          </button>
        </div>
      </div>

      {posts.length === 0 ? (
        <section className="card empty">
          <Megaphone size={28} className="muted" />
          <h2>No announcements yet</h2>
          <p className="muted">Announcements go to all {STUDENT_COUNT} students by email and in their course inbox. You’ll see who has read each one.</p>
          <button className="btn btn-primary" onClick={() => setComposer('new')}>
            <Plus size={16} /> Write the first one
          </button>
        </section>
      ) : (
        <div className="split">
          <section className={`card list-pane${isPhone && selected ? ' hidden' : ''}`}>
            <div className="card-head">
              <h2>Course posts</h2>
              <span className="muted small">{posts.length} posts</span>
            </div>
            <Tabs
              value={filter}
              onChange={(v) => setFilter(v as ProfFilter)}
              options={[
                { v: 'all', label: 'All' },
                { v: 'drafts', label: 'Drafts' },
                { v: 'sent', label: 'Sent' },
              ]}
            />
            <ul className="post-list">
              {shown.length === 0 && <li className="muted small pad">Nothing here.</li>}
              {shown.map((a) => (
                <li key={a.id}>
                  <button className={`post-item${a.id === selectedId ? ' selected' : ''}`} onClick={() => select(a.id)}>
                    <div className="post-top">
                      <strong className="ellipsis">{a.title}</strong>
                      <span className="muted small nowrap">{fmtDate(a.sentAt ?? a.createdAt)}</span>
                    </div>
                    <div className="muted small ellipsis">{excerpt(a.body)}</div>
                    <PostStatus a={a} />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {selected ? (
            <section className="card detail-pane">
              {isPhone && (
                <button className="link-btn back" onClick={() => select(null)}>
                  <ArrowLeft size={16} /> Course posts
                </button>
              )}
              <ProfDetail key={selected.id} a={selected} onEdit={() => setComposer(selected)} onDeleted={() => select(null)} />
            </section>
          ) : (
            !isPhone && (
              <section className="card detail-pane empty">
                <p className="muted">Select a post to see it and its read receipts.</p>
              </section>
            )
          )}
        </div>
      )}

      {composer && (
        <Composer
          existing={composer === 'new' ? null : composer}
          onClose={() => setComposer(null)}
          onDone={(id) => {
            setComposer(null);
            setFilter('all');
            select(id);
          }}
        />
      )}
    </div>
  );
}

function PostStatus({ a }: { a: Announcement }) {
  if (a.status === 'draft') return <Badge tone="draft">Draft</Badge>;
  if (a.status === 'scheduled') return <Badge tone="info"><Clock size={12} /> {fmtDateTime(a.scheduledFor!)}</Badge>;
  if (a.status === 'sending') return <Badge tone="new">Sending {a.delivered} of {STUDENT_COUNT}</Badge>;
  return (
    <Badge tone="ok">
      <Check size={12} /> Sent · {a.readBy.length} of {STUDENT_COUNT} seen
    </Badge>
  );
}

function ProfDetail({ a, onEdit, onDeleted }: { a: Announcement; onEdit(): void; onDeleted(): void }) {
  const { state, actions } = useStore();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const files = a.attachmentIds.map((id) => state.files.find((f) => f.id === id)).filter(Boolean) as CourseFile[];
  const readSet = new Set(a.readBy);
  const notSeen = ROSTER.filter((s) => !readSet.has(s.id));
  const pct = Math.round((a.readBy.length / STUDENT_COUNT) * 100);
  const recentlyReminded = a.remindedAt && Date.now() - new Date(a.remindedAt).getTime() < 3_600_000;

  return (
    <div className="detail">
      <div className="detail-head">
        <div>
          <h2 className="detail-title">{a.title}</h2>
          <div className="muted small">
            {a.authorName} · {fmtDateTime(a.sentAt ?? a.createdAt)}
          </div>
        </div>
        {a.status === 'sent' && <Badge tone="ok"><Check size={12} /> Sent</Badge>}
        {a.status === 'draft' && <Badge tone="draft">Draft</Badge>}
        {a.status === 'scheduled' && <Badge tone="info">Scheduled</Badge>}
        {a.status === 'sending' && <Badge tone="new">Sending</Badge>}
      </div>

      <Body text={a.body} />
      <Attachments files={files} onOpen={openFile} />

      {/* Before: drafts and scheduled posts */}
      {(a.status === 'draft' || a.status === 'scheduled') && (
        <div className="panel">
          {a.status === 'scheduled' && (
            <div className="with-icon strong-line">
              <Clock size={16} /> Scheduled for {fmtDateTime(a.scheduledFor!)} · sends to all {STUDENT_COUNT} students
            </div>
          )}
          {confirming ? (
            <div className="confirm">
              <p>
                <strong>Send “{a.title}” to {STUDENT_COUNT} students now?</strong>
                <br />
                <span className="muted small">Sections 01–04 get an email and an in-app notification. Sent announcements can’t be unsent.</span>
              </p>
              <div className="row-actions">
                <button className="btn btn-ghost" onClick={() => setConfirming(false)}>
                  Back
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    actions.sendNow(a.id);
                    toast(`Sending to ${STUDENT_COUNT} students…`);
                  }}
                >
                  <Send size={15} /> Yes, send now
                </button>
              </div>
            </div>
          ) : (
            <div className="row-actions">
              <button
                className="btn btn-ghost danger push-left"
                onClick={() => {
                  if (confirm(`Delete “${a.title}”?`)) {
                    actions.deleteAnnouncement(a.id);
                    onDeleted();
                  }
                }}
              >
                <Trash2 size={15} /> Delete
              </button>
              {a.status === 'scheduled' && (
                <button className="btn btn-ghost" onClick={() => actions.cancelSchedule(a.id)}>
                  Cancel schedule
                </button>
              )}
              <button className="btn btn-ghost" onClick={onEdit}>
                <Pencil size={15} /> Edit
              </button>
              <button className="btn btn-primary" onClick={() => setConfirming(true)}>
                <Send size={15} /> Send now to {STUDENT_COUNT}
              </button>
            </div>
          )}
        </div>
      )}

      {/* During: delivery progress */}
      {a.status === 'sending' && (
        <div className="panel">
          <div className="receipt-head">
            <span className="with-icon">
              <Send size={15} /> Delivering
            </span>
            <span className="muted small">{STUDENT_COUNT} recipients</span>
          </div>
          <div className="big-line">
            <span>
              {a.delivered} of {STUDENT_COUNT} inboxes
            </span>
            <span className="teal">{Math.round((a.delivered / STUDENT_COUNT) * 100)}%</span>
          </div>
          <Progress value={(a.delivered / STUDENT_COUNT) * 100} />
          <p className="muted small">You can leave this page — delivery keeps going. Read receipts appear as students open it.</p>
        </div>
      )}

      {/* After: read receipts */}
      {a.status === 'sent' && (
        <>
          <div className="panel">
            <div className="receipt-head">
              <span className="with-icon">
                <Eye size={15} /> Read receipts
              </span>
              <span className="muted small">{STUDENT_COUNT} recipients</span>
            </div>
            <div className="big-line">
              <span>
                {a.readBy.length} of {STUDENT_COUNT} have seen this
              </span>
              <span className="teal">{pct}%</span>
            </div>
            <Progress value={pct} />
          </div>

          {notSeen.length > 0 ? (
            <div className="not-seen">
              <div className="label-row">Not seen yet ({notSeen.length})</div>
              <ul className={`seen-list${showAll ? ' all' : ''}`}>
                {(showAll ? notSeen : notSeen.slice(0, 3)).map((s) => (
                  <li key={s.id}>
                    <span>{s.name}</span>
                    <span className="muted small">Section {s.section}</span>
                  </li>
                ))}
              </ul>
              <div className="row-actions">
                <button className="link-btn teal push-left" onClick={() => setShowAll(!showAll)}>
                  {showAll ? 'Show fewer' : `Show all ${notSeen.length}`}
                </button>
                {recentlyReminded ? (
                  <span className="muted small with-icon">
                    <Bell size={14} /> Reminded {a.remindedCount} students {timeAgo(a.remindedAt!)}
                  </span>
                ) : (
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      actions.remind(a.id, notSeen.length);
                      toast(`Reminder sent to ${notSeen.length} students`);
                    }}
                  >
                    <Bell size={15} /> Remind the {notSeen.length} who haven’t seen it
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="panel small with-icon success-text">
              <Check size={14} /> Everyone has seen this.
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Composer({ existing, onClose, onDone }: { existing: Announcement | null; onClose(): void; onDone(id: string): void }) {
  const { state, actions } = useStore();
  const toast = useToast();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [attach, setAttach] = useState<string[]>(existing?.attachmentIds ?? []);
  const [mode, setMode] = useState<'send' | 'schedule'>(existing?.status === 'scheduled' ? 'schedule' : 'send');
  const initialWhen = existing?.scheduledFor ? new Date(existing.scheduledFor) : (() => {
    const d = new Date(Date.now() + 86_400_000);
    d.setHours(9, 0, 0, 0);
    return d;
  })();
  const [date, setDate] = useState(toDateInput(initialWhen));
  const [time, setTime] = useState(toTimeInput(initialWhen));
  const [confirming, setConfirming] = useState(false);
  const upload = useRef<HTMLInputElement>(null);

  // Offer files from the two newest modules plus anything already attached.
  const recentModules = [...state.modules].sort((a, b) => b.number - a.number).slice(0, 2);
  const offered = state.files.filter(
    (f) =>
      (f.status === 'uploaded' || f.status === 'uploading') &&
      (attach.includes(f.id) || recentModules.some((m) => m.id === f.moduleId)),
  );
  const ready = title.trim() && body.trim();
  const when = new Date(`${date}T${time}`);
  const badWhen = mode === 'schedule' && (isNaN(when.getTime()) || when.getTime() < Date.now());
  const pendingUploads = attach.some((id) => state.files.find((f) => f.id === id)?.status === 'uploading');
  const hiddenFromStudents = attach
    .map((id) => state.files.find((f) => f.id === id))
    .filter((f) => f && f.status === 'uploaded' && !visibleToStudents(state, f));

  const save = (kind: 'draft' | 'send' | 'schedule') => {
    const payload = { title: title.trim(), body: body.trim(), attachmentIds: attach };
    let id: string;
    if (existing) {
      id = existing.id;
      actions.updateAnnouncement(id, payload);
      if (kind === 'send') actions.sendNow(id);
      else if (kind === 'schedule') actions.schedule(id, when.toISOString());
      else if (existing.status === 'scheduled') actions.cancelSchedule(id);
    } else {
      id = actions.createAnnouncement({ ...payload, mode: kind, scheduledFor: kind === 'schedule' ? when.toISOString() : undefined });
    }
    toast(
      kind === 'send'
        ? `Sending to ${STUDENT_COUNT} students…`
        : kind === 'schedule'
          ? `Scheduled for ${fmtDateTime(when.toISOString())}`
          : 'Draft saved',
    );
    onDone(id);
  };

  return (
    <Modal
      title={existing ? 'Edit announcement' : 'New announcement'}
      onClose={onClose}
      footer={
        confirming ? (
          <>
            <button className="btn btn-ghost" onClick={() => setConfirming(false)}>
              Back to editing
            </button>
            <button className="btn btn-primary" onClick={() => save('send')}>
              <Send size={15} /> Yes, send to {STUDENT_COUNT} students
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-ghost push-left" disabled={!ready} onClick={() => save('draft')}>
              Save draft
            </button>
            {mode === 'send' ? (
              <button className="btn btn-primary" disabled={!ready || pendingUploads} onClick={() => setConfirming(true)}>
                <Send size={15} /> Send to {STUDENT_COUNT} students
              </button>
            ) : (
              <button className="btn btn-primary" disabled={!ready || badWhen || pendingUploads} onClick={() => save('schedule')}>
                <Clock size={15} /> Schedule
              </button>
            )}
          </>
        )
      }
    >
      {confirming ? (
        <div className="confirm-summary">
          <h3>{title}</h3>
          <ul>
            <li>
              Goes to <strong>all {STUDENT_COUNT} students</strong> in sections 01–04, by email and in their course inbox.
            </li>
            <li>{attach.length ? `${attach.length} attachment${attach.length > 1 ? 's' : ''}` : 'No attachments'}.</li>
            {hiddenFromStudents.length > 0 && (
              <li className="warn">
                {hiddenFromStudents.length} attached file{hiddenFromStudents.length > 1 ? 's are' : ' is'} in an unpublished module — students can still
                open {hiddenFromStudents.length > 1 ? 'them' : 'it'} from this announcement.
              </li>
            )}
            <li>Sent announcements can’t be unsent. You’ll see who has read it.</li>
          </ul>
        </div>
      ) : (
        <form className="form" onSubmit={(e) => e.preventDefault()}>
          <label>
            Title
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Module 15 slides are up" />
          </label>
          <label>
            Message
            <textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write what students need to know and do." />
          </label>

          <fieldset>
            <legend>Attach files</legend>
            <ul className="attach-pick">
              {offered.map((f) => {
                const m = state.modules.find((x) => x.id === f.moduleId);
                return (
                  <li key={f.id}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={attach.includes(f.id)}
                        onChange={(e) => setAttach(e.target.checked ? [...attach, f.id] : attach.filter((x) => x !== f.id))}
                      />
                      <FileIcon kind={f.kind} />
                      <span className="ellipsis">{f.name}</span>
                      <span className="muted small nowrap">
                        {f.status === 'uploading' ? `uploading ${Math.floor(f.progress)}%` : m ? `Module ${m.number}` : 'Uploaded here'}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="link-btn teal" onClick={() => upload.current?.click()}>
              <Upload size={14} /> Upload a file
            </button>
            <input
              ref={upload}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) setAttach([...attach, ...actions.addFiles(null, Array.from(e.target.files))]);
                e.target.value = '';
              }}
            />
          </fieldset>

          <fieldset>
            <legend>When</legend>
            <div className="radio-row">
              <label className="check">
                <input type="radio" checked={mode === 'send'} onChange={() => setMode('send')} /> Send now
              </label>
              <label className="check">
                <input type="radio" checked={mode === 'schedule'} onChange={() => setMode('schedule')} /> Schedule
              </label>
            </div>
            {mode === 'schedule' && (
              <div className="form-row">
                <label>
                  Date
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
                <label>
                  Time
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                </label>
              </div>
            )}
            {badWhen && <div className="form-error">Pick a time in the future.</div>}
          </fieldset>
        </form>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Student                                                             */
/* ------------------------------------------------------------------ */

function StudentAnnouncements({ studentId }: { studentId: string }) {
  const { state, actions } = useStore();
  const isPhone = useMedia('(max-width: 767px)');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const inbox = inboxFor(state, studentId);
  const unread = inbox.filter((a) => !a.readBy.includes(studentId));

  // Keep an item visible in the Unread tab after it's opened, until the tab changes.
  const [sticky, setSticky] = useState<string[]>([]);
  useEffect(() => setSticky([]), [filter]);
  const shown = filter === 'all' ? inbox : inbox.filter((a) => !a.readBy.includes(studentId) || sticky.includes(a.id));

  const [selectedId, select] = useSelection(shown.map((a) => a.id), !isPhone);
  const selected = inbox.find((a) => a.id === selectedId) ?? null;

  useEffect(() => {
    if (selected && !selected.readBy.includes(studentId)) {
      setSticky((s) => [...s, selected.id]);
      actions.markRead(selected.id, studentId);
    }
  }, [selected, studentId, actions]);

  const files = selected
    ? (selected.attachmentIds.map((id) => state.files.find((f) => f.id === id)).filter((f) => f && f.status === 'uploaded') as CourseFile[])
    : [];

  return (
    <div className="page">
      <div className={`page-head${isPhone && selected ? ' hide-phone' : ''}`}>
        <div>
          <h1>Announcements</h1>
          <p className="muted">Course updates from {state.course.professor}</p>
        </div>
      </div>

      {inbox.length === 0 ? (
        <section className="card empty">
          <Megaphone size={28} className="muted" />
          <h2>No announcements yet</h2>
          <p className="muted">When {state.course.professor} posts an update, it shows up here and in your email.</p>
        </section>
      ) : (
        <div className="split">
          <section className={`card list-pane${isPhone && selected ? ' hidden' : ''}`}>
            <div className="card-head">
              <h2>Course inbox</h2>
              <span className="muted small">{inbox.length} messages</span>
            </div>
            <Tabs
              value={filter}
              onChange={(v) => setFilter(v as "all" | "unread")}
              options={[
                { v: 'all', label: 'All' },
                { v: 'unread', label: `Unread · ${unread.length}` },
              ]}
            />
            <ul className="post-list">
              {shown.length === 0 && <li className="muted small pad">You’re all caught up.</li>}
              {shown.map((a) => {
                const isUnread = !a.readBy.includes(studentId);
                return (
                  <li key={a.id}>
                    <button className={`post-item${a.id === selectedId ? ' selected' : ''}${isUnread ? ' unread' : ''}`} onClick={() => select(a.id)}>
                      <div className="post-top">
                        <strong className="ellipsis">
                          {isUnread && <span className="unread-dot" aria-label="Unread" />}
                          {a.title}
                        </strong>
                        <span className="muted small nowrap">{fmtDate(a.sentAt!)}</span>
                      </div>
                      <div className="muted small ellipsis">{excerpt(a.body)}</div>
                      {isUnread && a.remindedAt && (
                        <Badge tone="draft">
                          <Bell size={11} /> Reminder from {state.course.professor}
                        </Badge>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {selected ? (
            <section className="card detail-pane">
              {isPhone && (
                <button className="link-btn back" onClick={() => select(null)}>
                  <ArrowLeft size={16} /> Course inbox
                </button>
              )}
              <div className="detail">
                <div className="detail-head">
                  <div>
                    <h2 className="detail-title">{selected.title}</h2>
                    <div className="muted small">
                      {selected.authorName} · {fmtDateTime(selected.sentAt!)}
                    </div>
                  </div>
                </div>
                <Body text={selected.body} />
                <Attachments
                  files={files}
                  onOpen={(f) => {
                    actions.markFileOpened(studentId, f.id);
                    openFile(f);
                  }}
                />
                <div className="seen-note">
                  <Eye size={15} /> {state.course.professor.replace('Prof. Anita ', 'Prof. ')} can see you’ve opened this
                </div>
              </div>
            </section>
          ) : (
            !isPhone && (
              <section className="card detail-pane empty">
                <p className="muted">
                  <X size={14} /> Nothing selected
                </p>
              </section>
            )
          )}
        </div>
      )}
    </div>
  );
}
