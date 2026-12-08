import { useState } from 'react';
import { api, qs } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useFetch, useDebounced, useForm } from '../hooks.js';
import { required, minLength } from '../validators.js';
import Field from '../components/Field.jsx';
import Pagination from '../components/Pagination.jsx';
import StateMessage from '../components/StateMessage.jsx';

export default function Groups() {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [joined, setJoined] = useState('');
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');
  const dq = useDebounced(q);
  const { loading, error, data, reload } = useFetch(() => api.get(`/groups${qs({ page, limit: 6, q: dq, joined })}`), [page, dq, joined]);
  const courses = useFetch(() => api.get(`/courses${qs({ limit: 100, mine: 'true' })}`), []);

  async function act(g, action) {
    setMsg('');
    try { await api.post(`/groups/${g._id}/${action}`); reload(); } catch (e) { setMsg(e.message); }
  }
  async function remove(g) {
    if (!window.confirm(`Delete group "${g.name}"?`)) return;
    try { await api.del(`/groups/${g._id}`); reload(); } catch (e) { setMsg(e.message); }
  }

  return (
    <>
      <div className="section-head"><div><p className="eyebrow">COLLABORATE</p><h1>Study groups</h1></div></div>
      {user.role !== 'admin' && courses.data && <NewGroup courses={courses.data.data} onCreated={reload} />}
      <section className="panel filters-bar" aria-label="Filters">
        <Field label="Search" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="Group name" />
        <Field label="Show" as="select" value={joined} onChange={e => { setJoined(e.target.value); setPage(1); }}>
          <option value="">All groups</option><option value="true">Groups I joined</option>
        </Field>
      </section>
      <p className="message" role="alert">{msg}</p>
      <StateMessage loading={loading} error={error} empty={data && data.data.length === 0} emptyText="No study groups yet." onRetry={reload} />
      <div className="card-grid">
        {data && data.data.map(g => (
          <article className="card" key={g._id}>
            <header><span className="tag">{g.course?.code}</span></header>
            <h2>{g.name}</h2>
            <p className="muted-text">{g.memberCount}/{g.maxMembers} members: {g.members.map(m => m.name).join(', ')}</p>
            <footer>
              <small>Owner: {g.owner?.name}</small>
              <span className="row">
                {user.role === 'student' && (g.joined
                  ? <button className="btn ghost" onClick={() => act(g, 'leave')}>Leave</button>
                  : <button className="btn primary" disabled={g.memberCount >= g.maxMembers} onClick={() => act(g, 'join')}>Join</button>)}
                {(user.role === 'admin' || g.owner?._id === user.id) && <button className="btn ghost" onClick={() => remove(g)}>Delete</button>}
              </span>
            </footer>
          </article>
        ))}
      </div>
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  );
}

function NewGroup({ courses, onCreated }) {
  const [err, setErr] = useState('');
  const form = useForm({ courseId: '', name: '', maxMembers: '6' }, {
    courseId: required('Course'), name: [required('Name'), minLength('Name', 3)],
    maxMembers: v => (Number(v) >= 2 && Number(v) <= 50 ? '' : 'Between 2 and 50 members.')
  });
  async function submit(e) {
    e.preventDefault(); form.touchAll(); if (!form.valid) return;
    try { await api.post('/groups', { ...form.values, maxMembers: Number(form.values.maxMembers) }); form.reset(); setErr(''); onCreated(); }
    catch (x) { setErr(x.message); }
  }
  return (
    <section className="panel">
      <h2>Start a group</h2>
      <form className="grid-form" onSubmit={submit} noValidate>
        <Field label="Course" as="select" {...form.bind('courseId')}>
          <option value="">Choose...</option>
          {courses.map(c => <option key={c._id} value={c._id}>{c.code} - {c.title}</option>)}
        </Field>
        <Field label="Group name" {...form.bind('name')} />
        <Field label="Max members" type="number" {...form.bind('maxMembers')} />
        <div className="form-actions"><button className="btn primary" type="submit">Create group</button></div>
      </form>
      <p className="message" role="alert">{err}</p>
    </section>
  );
}
