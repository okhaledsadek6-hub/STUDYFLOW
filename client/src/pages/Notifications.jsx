import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useFetch } from '../hooks.js';
import Pagination from '../components/Pagination.jsx';
import StateMessage from '../components/StateMessage.jsx';

export default function Notifications() {
  const [page, setPage] = useState(1);
  const { loading, error, data, reload } = useFetch(() => api.get(`/notifications?limit=10&page=${page}`), [page]);
  const changed = () => window.dispatchEvent(new Event('sf:notifications-changed'));

  // A live notification arrives over the socket: refresh the list.
  useEffect(() => {
    window.addEventListener('sf:notification', reload);
    return () => window.removeEventListener('sf:notification', reload);
  }, [reload]);

  async function markRead(n) { await api.patch(`/notifications/${n._id}/read`); reload(); changed(); }
  async function markAll() { await api.patch('/notifications/read-all'); reload(); changed(); }

  return (
    <>
      <div className="section-head">
        <div><p className="eyebrow">LIVE UPDATES</p><h1>Notifications</h1></div>
        <button className="btn ghost" onClick={markAll}>Mark all as read</button>
      </div>
      <StateMessage loading={loading} error={error} empty={data && data.data.length === 0} emptyText="You are all caught up." onRetry={reload} />
      <ul className="plain-list">
        {data && data.data.map(n => (
          <li key={n._id} className={n.read ? 'read' : 'unread'}>
            <span className="tag">{n.type}</span> {n.link ? <Link to={n.link} onClick={() => !n.read && markRead(n)}>{n.message}</Link> : n.message}
            <small> {new Date(n.createdAt).toLocaleString()}</small>
            {!n.read && <button className="btn ghost" onClick={() => markRead(n)}>Mark read</button>}
          </li>
        ))}
      </ul>
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  );
}
