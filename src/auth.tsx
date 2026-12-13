import { createContext, useContext, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ACCOUNTS } from './data/seed';
import type { Account, Role } from './types';

const KEY = 'eduflex:session';

interface Auth {
  user: Account | null;
  login(email: string, password: string, role: Role): string | null;
  logout(): void;
}

const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(() => {
    const id = localStorage.getItem(KEY);
    return ACCOUNTS.find((a) => a.id === id) ?? null;
  });

  const login: Auth['login'] = (email, password, role) => {
    const acc = ACCOUNTS.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
    if (!acc || acc.password !== password) return 'That email and password don’t match an account.';
    if (acc.role !== role)
      return `This is a ${acc.role} account. Switch to “${acc.role === 'professor' ? 'Professor' : 'Student'}” above to sign in.`;
    localStorage.setItem(KEY, acc.id);
    setUser(acc);
    return null;
  };

  const logout = () => {
    localStorage.removeItem(KEY);
    setUser(null);
  };

  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/** The signed-in user; only call below <RequireAuth>. */
export function useUser() {
  const { user } = useAuth();
  if (!user) throw new Error('Not signed in');
  return user;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}
