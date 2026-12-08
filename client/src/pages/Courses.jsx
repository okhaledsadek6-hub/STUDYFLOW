import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, qs } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useFetch, useDebounced, useForm } from '../hooks.js';
import { required, minLength } from '../validators.js';
import Field from '../components/Field.jsx';
import Pagination from '../components/Pagination.jsx';
import StateMessage from '../components/StateMessage.jsx';

export default function Courses() {
  const { user } = useAuth();
  const isStudent = user.role === 'student';
  const [filters, setFilters] = useState({ q: '', status: '', mine: '', sort: 'newest' });
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const q = useDebounced(filters.q);
  const { loading, error, data, reload } = useFetch(
    () => api.get(`/courses${qs({ page, limit: 6, q, status: filters.status, mine: filters.mine, sort: filters.sort })}`),
    [page, q, filters.status, filters.mine, filters.sort]
  );
  const set = (k, v) => { setFilters(f => ({ ...f, [k]: v })); setPage(1); };

  async function toggleEnroll(c) {
    setNotice('');
    try { c.enrolled ? await api.del(`/courses/${c._id}/enroll`) : await api.post(`/courses/${c._id}/enroll`); reload(); }
    catch (e) { setNotice(e.message); }
  }

  return (
    <>
      <div className="section-head"><div><p className="eyebrow">CATALOG</p><h1>Courses</h1></div></div>
      {!isStudent && <NewCourse onCreated={reload} />}
      <section className="panel filters-bar" aria-label="Filters">
        <Field label="Search" placeholder="Title, code or description" value={filters.q} onChange={e => set('q', e.target.value)} />
        <Field label="Show" as="select" value={filters.mine} onChange={e => set('mine', e.target.value)}>
          <option value="">{isStudent ? 'All open courses' : 'All courses'}</option>
          <option value="true">{isStudent ? 'My enrollments' : 'My courses'}</option>
        </Field>
        {!isStudent && (
          <Field label="Status" as="select" value={filters.status} onChange={e => set('status', e.target.value)}>
            <option value="">Any</option><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option>
          </Field>
        )}
        <Field label="Sort by" as="select" value={filters.sort} onChange={e => set('sort', e.target.value)}>
          <option value="newest">Newest</option><option value="title">Title</option><option value="code">Code</option>
        </Field>
      </section>
      <p className="message" role="alert">{notice}</p>
      <StateMessage loading={loading} error={error} empty={data && data.data.length === 0} emptyText="No courses match your filters." onRetry={reload} />
      <div className="card-grid">
        {data && data.data.map(c => (
          <article className="card" key={c._id}>
            <header><span className="tag">{c.code}</span>{c.status !== 'active' && <span className="tag muted">{c.status}</span>}</header>
            <h2><Link to={`/courses/${c._id}`}>{c.title}</Link></h2>
            <p className="muted-text">{c.description || 'No description.'}</p>
            <footer>
              <small>{c.owner?.name} - {c.enrolledCount}/{c.capacity} enrolled</small>
              {isStudent && <button className={`btn ${c.enrolled ? 'ghost' : 'primary'}`} onClick={() => toggleEnroll(c)}>{c.enrolled ? 'Leave' : 'Enroll'}</button>}
            </footer>
          </article>
        ))}
      </div>
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  );
}

function NewCourse({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const form = useForm({ title: '', code: '', description: '', capacity: '40' }, {
    title: [required('Title'), minLength('Title', 3)], code: [required('Code'), minLength('Code', 2)],
    capacity: v => (Number(v) >= 1 && Number(v) <= 1000 ? '' : 'Capacity must be between 1 and 1000.')
  });
  async function submit(e) {
    e.preventDefault(); form.touchAll(); if (!form.valid) return;
    try { await api.post('/courses', { ...form.values, capacity: Number(form.values.capacity) }); form.reset(); setOpen(false); setErr(''); onCreated(); }
    catch (x) { setErr(x.message); }
  }
  if (!open) return <button className="btn primary" onClick={() => setOpen(true)}>+ New course</button>;
  return (
    <section className="panel">
      <h2>New course</h2>
      <form className="grid-form" onSubmit={submit} noValidate>
        <Field label="Title" {...form.bind('title')} />
        <Field label="Code" placeholder="CS301" {...form.bind('code')} />
        <Field label="Capacity" type="number" min="1" max="1000" {...form.bind('capacity')} />
        <Field label="Description" as="textarea" rows="2" {...form.bind('description')} />
        <div className="form-actions"><button className="btn primary" type="submit">Create</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
      </form>
      <p className="message" role="alert">{err}</p>
    </section>
  );
}
