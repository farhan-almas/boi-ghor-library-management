import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

const save = (data) => {
  localStorage.setItem('lp_token', data.token);
  localStorage.setItem('lp_user', JSON.stringify(data.user));
};
const forget = () => {
  localStorage.removeItem('lp_token');
  localStorage.removeItem('lp_user');
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem('lp_user')); } catch { /* ignore a damaged value */ }
    if (stored && localStorage.getItem('lp_token')) {
      setUser(stored);
      // Re-check with the server so a changed role or ended session shows up right away.
      api.get('/account/me').then(({ user: fresh }) => {
        localStorage.setItem('lp_user', JSON.stringify(fresh));
        setUser(fresh);
      }).catch(() => {});
    } else {
      forget();
    }
    setLoading(false);
    const ended = () => setUser(null);
    window.addEventListener('lp:session-ended', ended);
    return () => window.removeEventListener('lp:session-ended', ended);
  }, []);

  const applySession = useCallback((data) => {
    save(data);
    setUser(data.user);
    return data.user;
  }, []);

  const login = async (email, password, teacherCode) => applySession(await api.post('/auth/login', {
    email, password, ...(teacherCode ? { teacher_code: teacherCode } : {}),
  }));

  // Teachers use their own endpoint; the server decides the role, not the form.
  const register = async (payload, asTeacher = false) => applySession(
    await api.post(asTeacher ? '/auth/register/teacher' : '/auth/register', payload)
  );

  const logout = () => { forget(); setUser(null); };
  const updateUser = (patch) => setUser((current) => {
    const next = { ...current, ...patch };
    localStorage.setItem('lp_user', JSON.stringify(next));
    return next;
  });

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, applySession, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
