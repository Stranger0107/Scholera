import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { GraduationCap, Presentation } from 'lucide-react';
import { useAuth } from '../auth';
import { ACCOUNTS } from '../data/seed';
import { Logo } from '../components/Layout';
import type { Role } from '../types';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [role, setRole] = useState<Role>('professor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (user) return <Navigate to="/modules" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) return setError('Enter your university email and password.');
    const err = login(email, password, role);
    if (err) return setError(err);
    nav('/modules', { replace: true });
  };

  const fill = (r: Role) => {
    const acc = ACCOUNTS.find((a) => a.role === r)!;
    setRole(r);
    setEmail(acc.email);
    setPassword(acc.password);
    setError(null);
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <Logo />
        <h1>Sign in</h1>
        <p className="muted">CS 301 · Data Structures · Spring term</p>

        <div className="segmented" role="tablist" aria-label="I am a">
          <button type="button" role="tab" aria-selected={role === 'professor'} className={role === 'professor' ? 'on' : ''} onClick={() => setRole('professor')}>
            <Presentation size={16} /> Professor
          </button>
          <button type="button" role="tab" aria-selected={role === 'student'} className={role === 'student' ? 'on' : ''} onClick={() => setRole('student')}>
            <GraduationCap size={16} /> Student
          </button>
        </div>

        <form onSubmit={submit} className="form">
          <label>
            University email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={role === 'professor' ? 'name@scholera.edu' : 'firstname.lastname@scholera.edu'} autoComplete="username" />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </label>
          {error && <div className="form-error">{error}</div>}
          <button className="btn btn-primary btn-block" type="submit">
            Sign in as {role === 'professor' ? 'professor' : 'student'}
          </button>
        </form>

        <div className="demo-box">
          <div className="eyebrow">Demo accounts</div>
          {ACCOUNTS.map((a) => (
            <div key={a.id} className="demo-row">
              <div>
                <div className="demo-name">{a.name}</div>
                <div className="muted small">
                  {a.email} · {a.password}
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => fill(a.role)}>
                Use
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
