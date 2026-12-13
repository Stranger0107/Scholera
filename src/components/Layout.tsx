import { useEffect, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bell, BookOpen, ChartColumn, ChevronRight, ClipboardList, Ellipsis, Folder, Library, LogOut, RotateCcw, Settings, Users, X,
} from 'lucide-react';
import { useAuth, useUser } from '../auth';
import { useStore } from '../store/store';
import { useToast } from './ui';
import CourseSwitcher from './CourseSwitcher';

const NAV = [
  { label: 'Courses', icon: Library, to: null },
  { label: 'Modules', icon: Folder, to: '/modules' },
  { label: 'Announcements', icon: Bell, to: '/announcements' },
  { label: 'Assignments', icon: ClipboardList, to: null },
  { label: 'Grades', icon: ChartColumn, to: null },
  { label: 'People', icon: Users, to: null },
  { label: 'Settings', icon: Settings, to: null },
];

const TABS = [
  { label: 'Modules', icon: Folder, to: '/modules' },
  { label: 'Announcements', icon: Bell, to: '/announcements' },
  { label: 'Courses', icon: Library, to: null },
  { label: 'Assignments', icon: ClipboardList, to: null },
];

/** Menu items that don't fit in the tab bar; shown in the "More" sheet. */
const MORE = NAV.filter((n) => !TABS.some((t) => t.label === n.label));

export function Logo() {
  return (
    <div className="logo">
      <span className="logo-mark">
        <BookOpen size={16} strokeWidth={2.2} />
      </span>
      Scholera
    </div>
  );
}

export default function Layout({ page, unread = 0, children }: { page: string; unread?: number; children: ReactNode }) {
  const user = useUser();
  const { logout } = useAuth();
  const { state, actions } = useStore();
  const toast = useToast();
  const isProf = user.role === 'professor';
  const latestPublished = Math.max(0, ...state.modules.filter((m) => m.status === 'published').map((m) => m.number));
  const notHere = (label: string) => toast(`${label} isn’t part of this prototype — only Modules and Announcements are.`);
  const resetDemo = () => {
    if (confirm('Reset all demo data (modules, uploads, announcements) to the starting state?')) {
      actions.reset();
      toast('Demo data reset');
    }
  };
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  return (
    <div className="app">
      <aside className="sidebar">
        <Logo />
        <CourseSwitcher moduleLabel={latestPublished ? `Module ${latestPublished}` : 'No modules yet'} />
        <div className="eyebrow nav-label">Course menu</div>
        <nav className="nav">
          {NAV.map(({ label, icon: Icon, to }) =>
            to ? (
              <NavLink key={label} to={to} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
                <Icon size={16} />
                <span>{label}</span>
                {label === 'Announcements' && unread > 0 && <span className="nav-count">{unread}</span>}
              </NavLink>
            ) : (
              <button key={label} className="nav-item disabled" aria-disabled="true" title="Not part of this prototype" onClick={() => notHere(label)}>
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ),
          )}
        </nav>
        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar">{initials(user.name)}</span>
            <div>
              <div className="user-name">{user.name}</div>
              <div className="muted small">{isProf ? 'Professor' : 'Student · Section 02'}</div>
            </div>
          </div>
          <button className="link-btn" onClick={logout}>
            <LogOut size={14} /> Sign out
          </button>
          <button className="link-btn danger" onClick={resetDemo}>
            <RotateCcw size={14} /> Reset demo data
          </button>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <span className="muted">{state.course.code}</span>
          <ChevronRight size={14} className="muted" />
          <span className="crumb">{page}</span>
        </header>

        <header className="mobile-head">
          <Logo />
          {latestPublished > 0 && <span className="badge badge-new">Module {latestPublished}</span>}
        </header>

        <main className="content">{children}</main>
      </div>

      <nav className="tabbar">
        {TABS.map(({ label, icon: Icon, to }) =>
          to ? (
            <NavLink key={label} to={to} className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
              <span className="tab-icon">
                <Icon size={18} />
                {label === 'Announcements' && unread > 0 && <span className="dot" />}
              </span>
              {label}
            </NavLink>
          ) : (
            <button key={label} className="tab disabled" aria-disabled="true" title="Not part of this prototype" onClick={() => notHere(label)}>
              <span className="tab-icon">
                <Icon size={18} />
              </span>
              {label}
            </button>
          ),
        )}
        <button className={`tab${moreOpen ? ' active' : ''}`} aria-expanded={moreOpen} aria-haspopup="dialog" onClick={() => setMoreOpen(!moreOpen)}>
          <span className="tab-icon">
            <Ellipsis size={18} />
          </span>
          More
        </button>
      </nav>

      {moreOpen && (
        <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setMoreOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="More">
            <div className="sheet-handle" aria-hidden />
            <div className="sheet-head">
              <span className="avatar">{initials(user.name)}</span>
              <div className="grow">
                <div className="user-name">{user.name}</div>
                <div className="muted small">
                  {isProf ? 'Professor' : 'Student · Section 02'} · {state.course.code}
                </div>
              </div>
              <button className="icon-btn" onClick={() => setMoreOpen(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <ul className="sheet-list">
              {MORE.map(({ label, icon: Icon }) => (
                <li key={label}>
                  <button className="sheet-item disabled" aria-disabled="true" onClick={() => notHere(label)}>
                    <Icon size={18} /> {label}
                    <span className="muted small push">Not in prototype</span>
                  </button>
                </li>
              ))}
            </ul>
            <ul className="sheet-list">
              <li>
                <button className="sheet-item danger" onClick={() => (setMoreOpen(false), resetDemo())}>
                  <RotateCcw size={18} /> Reset demo data
                </button>
              </li>
              <li>
                <button className="sheet-item" onClick={logout}>
                  <LogOut size={18} /> Sign out
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export const initials = (name: string) =>
  name
    .replace('Prof. ', '')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');
