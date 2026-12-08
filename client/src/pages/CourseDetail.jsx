import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, fileUrl } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useFetch, useForm } from '../hooks.js';
import { required, minLength, futureOrToday } from '../validators.js';
import Field from '../components/Field.jsx';
import Pagination from '../components/Pagination.jsx';
import StateMessage from '../components/StateMessage.jsx';

export default function CourseDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const course = useFetch(() => api.get(`/courses/${id}`), [id]);
  const c = course.data?.course;
  const canSeeContent = c && (c.canManage || c.enrolled);
  const assignments = useFetch(() => (canSeeContent ? api.get(`/assignments?courseId=${id}&limit=5&page=${page}`) : Promise.resolve(null)), [id, page, !!canSeeContent]);

  if (course.loading || course.error) return <StateMessage loading={course.loading} error={course.error} onRetry={course.reload} />;
  return (
    <>
      <p><Link to="/courses">&larr; All courses</Link></p>
      <section className="welcome compact">
        <div>
          <p className="eyebrow">{c.code} - {c.status.toUpperCase()}</p>
          <h1>{c.title}</h1>
          <p>{c.description || 'No description.'}</p>
          <p><small>Taught by {c.owner.name} - {c.enrolledCount}/{c.capacity} enrolled</small></p>
        </div>
      </section>
      {!canSeeContent && <p className="state">Enroll in this course to see its assignments.</p>}
      {c.canManage && <NewAssignment courseId={id} onCreated={assignments.reload} />}
      {canSeeContent && (
        <section>
          <h2>Assignments</h2>
          <StateMessage loading={assignments.loading} error={assignments.error} empty={assignments.data && assignments.data.data.length === 0} emptyText="No assignments yet." onRetry={assignments.reload} />
          {assignments.data && assignments.data.data.map(a => <AssignmentCard key={a._id} a={a} isStudent={user.role === 'student'} onChanged={assignments.reload} />)}
          <Pagination meta={assignments.data?.meta} onChange={setPage} />
        </section>
      )}
      {c.canManage && <Students courseId={id} />}
    </>
  );
}

function NewAssignment({ courseId, onCreated }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const form = useForm({ title: '', description: '', dueDate: '', maxScore: '100' }, {
    title: [required('Title'), minLength('Title', 3)], dueDate: [required('Due date'), futureOrToday],
    maxScore: v => (Number(v) >= 1 && Number(v) <= 1000 ? '' : 'Max score must be between 1 and 1000.')
  });
  async function submit(e) {
    e.preventDefault(); form.touchAll(); if (!form.valid) return;
    try { await api.post('/assignments', { courseId, ...form.values, maxScore: Number(form.values.maxScore), dueDate: new Date(form.values.dueDate).toISOString() }); form.reset(); setOpen(false); setErr(''); onCreated(); }
    catch (x) { setErr(x.message); }
  }
  if (!open) return <button className="btn primary" onClick={() => setOpen(true)}>+ New assignment</button>;
  return (
    <section className="panel">
      <h2>New assignment</h2>
      <form className="grid-form" onSubmit={submit} noValidate>
        <Field label="Title" {...form.bind('title')} />
        <Field label="Due date" type="date" {...form.bind('dueDate')} />
        <Field label="Max score" type="number" {...form.bind('maxScore')} />
        <Field label="Description" as="textarea" rows="2" {...form.bind('description')} />
        <div className="form-actions"><button className="btn primary" type="submit">Create</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
      </form>
      <p className="message" role="alert">{err}</p>
    </section>
  );
}

function AssignmentCard({ a, isStudent, onChanged }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState('');
  const sub = a.mySubmission;
  const overdue = new Date(a.dueDate) < new Date();

  async function submit(e) {
    e.preventDefault(); setMsg('');
    if (!text.trim() && !file) { setMsg('Write an answer or attach a file.'); return; }
    const fd = new FormData();
    fd.append('assignmentId', a._id);
    if (text.trim()) fd.append('text', text.trim());
    if (file) fd.append('file', file);
    try { await api.post('/submissions', fd); setOpen(false); setText(''); setFile(null); onChanged(); }
    catch (x) { setMsg(x.message); }
  }

  return (
    <article className="card wide">
      <header><span className="tag">{a.maxScore} pts</span>{overdue && <span className="tag muted">past due</span>}</header>
      <h3>{a.title}</h3>
      <p className="muted-text">{a.description}</p>
      <p><small>Due {new Date(a.dueDate).toLocaleString()}</small></p>
      {isStudent && (
        <>
          {sub && <p className="result">Status: <strong>{sub.status}</strong>{sub.late ? ' (late)' : ''}{sub.status === 'graded' && <> - Score <strong>{sub.score}/{a.maxScore}</strong>{sub.feedback ? ` - "${sub.feedback}"` : ''}</>}
            {sub.fileUrl && <> - <a href={fileUrl(sub.fileUrl)} target="_blank" rel="noreferrer">{sub.fileName || 'file'}</a></>}</p>}
          {(!sub || sub.status !== 'graded') && !open && <button className="btn primary" onClick={() => setOpen(true)}>{sub ? 'Resubmit' : 'Submit work'}</button>}
          {open && (
            <form onSubmit={submit} noValidate>
              <Field label="Your answer" as="textarea" rows="3" value={text} onChange={e => setText(e.target.value)} />
              <Field label="Attachment (pdf, png, jpg, txt, zip, docx - max 5 MB)" type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,.zip,.docx" onChange={e => setFile(e.target.files[0] || null)} />
              <div className="form-actions"><button className="btn primary" type="submit">Send</button><button className="btn ghost" type="button" onClick={() => setOpen(false)}>Cancel</button></div>
              <p className="message" role="alert">{msg}</p>
            </form>
          )}
        </>
      )}
    </article>
  );
}

function Students({ courseId }) {
  const [page, setPage] = useState(1);
  const { loading, error, data, reload } = useFetch(() => api.get(`/courses/${courseId}/students?limit=8&page=${page}`), [courseId, page]);
  return (
    <section className="panel">
      <h2>Enrolled students</h2>
      <StateMessage loading={loading} error={error} empty={data && data.data.length === 0} emptyText="No students enrolled yet." onRetry={reload} />
      {data && data.data.length > 0 && (
        <div className="table-wrap">
          <table><thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Enrolled</th></tr></thead>
            <tbody>{data.data.map(s => <tr key={s._id}><td>{s.name}</td><td>{s.email}</td><td>{new Date(s.enrolledAt).toLocaleDateString()}</td></tr>)}</tbody></table>
        </div>
      )}
      <Pagination meta={data?.meta} onChange={setPage} />
    </section>
  );
}
