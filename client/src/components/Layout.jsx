import { useEffect, useState, useCallback } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useAuth } from '../AuthContext.jsx';
import { api, apiBase, getToken } from '../api.js';

const LINKS = [
  { to: '/', label: 'Dashboard', roles: ['admin', 'staff', 'student'], end: true },
  { to: '/courses', label: 'Courses', roles: ['admin', 'staff', 'student'] },
  { to: '/submissions', label: 'Submissions', roles: ['admin', 'staff', 'student'] },
  { to: '/groups', label: 'Study groups', roles: ['admin', 'staff', 'student'] },
  { to: '/reports', label: 'Reports', roles: ['admin', 'staff'] },
  { to: '/admin/users', label: 'Users', roles: ['admin'] }
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);

  const loadUnread = useCallback(() => {
    api.get('/notifications?limit=1&unread=true').then(d => setUnread(d.meta.unreadCount)).catch(() => {});
  }, []);

  // Live notifications over WebSockets.
  useEffect(() => {
    loadUnread();
    const socket = io(apiBase || undefined, { auth: cb => cb({ token: getToken() }), transports: ['websocket', 'polling'] });
    socket.on('notification', n => {
      setUnread(c => c + 1);
      setToast(n.message);
      window.dispatchEvent(new CustomEvent('sf:notification', { detail: n }));
    });
    return () => socket.close();
  }, [loadUnread]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const h = () => loadUnread();
    window.addEventListener('sf:notifications-changed', h);
    return () => window.removeEventListener('sf:notifications-changed', h);
  }, [loadUnread]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <span className="brand">STUDY<span>FLOW</span></span>
        <nav aria-label="Main" className="nav">
          {LINKS.filter(l => l.roles.includes(user.role)).map(l => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? 'active' : '')}>{l.label}</NavLink>
          ))}
        </nav>
        <div className="userbar">
          <button className="btn ghost bell" onClick={() => navigate('/notifications')} aria-label={`Notifications, ${unread} unread`}>
            Alerts{unread > 0 && <span className="badge">{unread}</span>}
          </button>
          <span className="who">{user.name} <small>({user.role})</small></span>
          <button className="btn ghost" onClick={async () => { await logout(); navigate('/login'); }}>Log out</button>
        </div>
      </header>
      <main id="main" className="container" tabIndex={-1}><Outlet /></main>
      <div className="toast-region" aria-live="polite">{toast && <div className="toast">{toast}</div>}</div>
      <footer>STUDYFLOW - Small steps, steady progress.</footer>
    </>
  );
}
