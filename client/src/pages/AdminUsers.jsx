import { useState } from 'react';
import { api, qs } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useFetch, useDebounced } from '../hooks.js';
import Field from '../components/Field.jsx';
import Pagination from '../components/Pagination.jsx';
import StateMessage from '../components/StateMessage.jsx';

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [filters, setFilters] = useState({ q: '', role: '', active: '' });
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');
  const q = useDebounced(filters.q);
  const { loading, error, data, reload } = useFetch(() => api.get(`/users${qs({ page, limit: 10, q, role: filters.role, active: filters.active })}`), [page, q, filters.role, filters.active]);
  const set = (k, v) => { setFilters(f => ({ ...f, [k]: v })); setPage(1); };

  async function update(u, patch) {
    setMsg('');
    try { await api.patch(`/users/${u.id}`, patch); reload(); } catch (e) { setMsg(e.message); }
  }

  return (
    <>
      <div className="section-head"><div><p className="eyebrow">ADMINISTRATION</p><h1>Users</h1></div></div>
      <section className="panel filters-bar" aria-label="Filters">
        <Field label="Search" value={filters.q} onChange={e => set('q', e.target.value)} placeholder="Name or email" />
        <Field label="Role" as="select" value={filters.role} onChange={e => set('role', e.target.value)}>
          <option value="">Any</option><option value="admin">Admin</option><option value="staff">Staff</option><option value="student">Student</option>
        </Field>
        <Field label="Status" as="select" value={filters.active} onChange={e => set('active', e.target.value)}>
          <option value="">Any</option><option value="true">Active</option><option value="false">Deactivated</option>
        </Field>
      </section>
      <p className="message" role="alert">{msg}</p>
      <StateMessage loading={loading} error={error} empty={data && data.data.length === 0} emptyText="No users match." onRetry={reload} />
      {data && data.data.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {data.data.map(u => (
                <tr key={u.id}>
                  <td>{u.name}</td><td>{u.email}</td>
                  <td>
                    <select aria-label={`Role for ${u.name}`} value={u.role} disabled={u.id === me.id} onChange={e => update(u, { role: e.target.value })}>
                      <option value="student">student</option><option value="staff">staff</option><option value="admin">admin</option>
                    </select>
                  </td>
                  <td><button className="btn ghost" disabled={u.id === me.id} onClick={() => update(u, { active: !u.active })}>{u.active ? 'Deactivate' : 'Reactivate'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  );
}
