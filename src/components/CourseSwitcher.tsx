import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useUser } from '../auth';
import { useStore } from '../store/store';

/**
 * The sidebar's "Your course" card, which opens a list of the user's own courses
 * (taught or enrolled), most recently viewed first, at most five.
 */
export default function CourseSwitcher({ moduleLabel }: { moduleLabel: string }) {
  const user = useUser();
  const { state, courses } = useStore();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const nav = useNavigate();
  const loc = useLocation();
  const isProf = user.role === 'professor';

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    // Focus the current course so arrow keys start from there.
    items.current[0]?.focus();
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const choose = (id: string) => {
    setOpen(false);
    if (id === state.course.id) return;
    courses.switchTo(id);
    nav(loc.pathname); // drop ?id= from the previous course
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
      wrap.current?.querySelector<HTMLButtonElement>('.course-card')?.focus();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const i = items.current.indexOf(document.activeElement as HTMLButtonElement);
      const next = (i + (e.key === 'ArrowDown' ? 1 : -1) + courses.recent.length) % courses.recent.length;
      items.current[next]?.focus();
    }
  };

  return (
    <div className="course-switch" ref={wrap} onKeyDown={onKey}>
      <button
        className="course-card"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Your course: ${state.course.code} ${state.course.name}. Switch course`}
        onClick={() => setOpen(!open)}
      >
        <div className="eyebrow">Your course</div>
        <div className="course-name">
          <span className="ellipsis">
            {state.course.code} · {state.course.name}
          </span>
          <ChevronDown size={14} className={`muted${open ? ' flip' : ''}`} />
        </div>
        <div className="muted small">{moduleLabel}</div>
      </button>

      {open && (
        <div className="course-menu" role="menu" aria-label="Switch course">
          <div className="eyebrow course-menu-label">Recently viewed</div>
          {courses.recent.map((c, i) => {
            const current = c.id === state.course.id;
            return (
              <button
                key={c.id}
                ref={(el) => {
                  items.current[i] = el;
                }}
                role="menuitemradio"
                aria-checked={current}
                className={`course-option${current ? ' is-current' : ''}`}
                onClick={() => choose(c.id)}
              >
                <div className="grow">
                  <div className="course-option-title ellipsis">
                    <strong>{c.code}</strong> · {c.name}
                  </div>
                  <div className="muted small ellipsis">{isProf ? c.schedule : c.professor}</div>
                </div>
                {current && <Check size={16} className="teal" />}
              </button>
            );
          })}
          <div className="course-menu-foot muted small">
            {courses.total > courses.recent.length
              ? `Showing your ${courses.recent.length} most recent of ${courses.total} courses`
              : `All ${courses.total} of your courses`}
          </div>
        </div>
      )}
    </div>
  );
}
