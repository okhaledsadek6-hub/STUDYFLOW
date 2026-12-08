import { useState } from 'react';
import { api, qs, fileUrl } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useFetch } from '../hooks.js';
import Field from '../components/Field.jsx';
import Pagination from '../components/Pagination.jsx';
import StateMessage from '../components/StateMessage.jsx';

export default function Submissions() {
  const { user } = useAuth();
  const canGrade = user.role !== 'student';
  const [filters, setFilters] = useState({ status: '', late: '', courseId: '' });
  const [page, setPage] = useState(1);
  const courses = useFetch(() => api.get(`/courses${qs({ limit: 100, mine: user.role === 'admin' ? '' : 'true' })}`), []);
  const { loading, error, data, reload } = useFetch(
    () => api.get(`/submissions${qs({ page, limit: 8, ...filters })}`), [page, filters.status, filters.late, filters.courseId]
  );
  const set = (k, v) => { setFilters(f => ({ ...f, [k]: v })); setPage(1); };

  return (
    <>
      <div className="section-head"><div><p className="eyebrow">{canGrade ? 'REVIEW QUEUE' : 'MY WORK'}</p><h1>Submissions</h1></div></div>
      <section className="panel filters-bar" aria-label="Filters">
        <Field label="Course" as="select" value={filters.courseId} onChange={e => set('courseId', e.target.value)}>
          <option value="">All courses</option>
          {courses.data && courses.data.data.map(c => <option key={c._id} value={c._id}>{c.code}</option>)}
        </Field>
        <Field label="Status" as="select" value={filters.status} onChange={e => set('status', e.target.value)}>
          <option value="">Any</option><option value="submitted">Awaiting grade</option><option value="graded">Graded</option>
        </Field>
        <Field label="Timing" as="select" value={filters.late} onChange={e => set('late', e.target.value)}>
          <option value="">Any</option><option value="true">Late only</option><option value="false">On time only</option>
        </Field>
      </section>
      <StateMessage loading={loading} error={error} empty={data && data.data.length === 0} emptyText="No submissions match your filters." onRetry={reload} />
      {data && data.data.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">Student</th><th scope="col">Assignment</th><th scope="col">Submitted</th><th scope="col">Status</th><th scope="col">Score</th><th scope="col">{canGrade ? 'Grade' : 'Feedback'}</th></tr></thead>
            <tbody>
              {data.data.map(s => (
                <tr key={s._id}>
                  <td>{s.student?.name}</td>
                  <td>{s.assignment?.title} <small>({s.course?.code})</small>
                    {s.fileUrl && <> <a href={fileUrl(s.fileUrl)} target="_blank" rel="noreferrer">file</a></>}</td>
                  <td>{new Date(s.submittedAt).toLocaleString()}{s.late && <span className="tag muted">late</span>}</td>
                  <td>{s.status}</td>
                  <td>{s.status === 'graded' ? `${s.score}/${s.assignment?.maxScore}` : '-'}</td>
                  <td>{canGrade ? <GradeForm s={s} onSaved={reload} /> : (s.feedback || '-')}</td>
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

function GradeForm({ s, onSaved }) {
  const [score, setScore] = useState(s.score ?? '');
  const [feedback, setFeedback] = useState(s.feedback || '');
  const [err, setErr] = useState('');
  const max = s.assignment?.maxScore ?? 100;
  const bad = score !== '' && (Number(score) < 0 || Number(score) > max);

  async function save(e) {
    e.preventDefault();
    if (score === '' || bad) { setErr(`Enter a score from 0 to ${max}.`); return; }
    try { await api.patch(`/submissions/${s._id}/grade`, { score: Number(score), feedback }); setErr(''); onSaved(); }
    catch (x) { setErr(x.message); }
  }
  return (
    <form className="inline-form" onSubmit={save} noValidate>
      <input aria-label={`Score for ${s.student?.name} (max ${max})`} type="number" min="0" max={max} value={score} onChange={e => setScore(e.target.value)} aria-invalid={bad ? 'true' : undefined} />
      <input aria-label={`Feedback for ${s.student?.name}`} placeholder="Feedback" value={feedback} onChange={e => setFeedback(e.target.value)} maxLength={1000} />
      <button className="btn primary" type="submit">{s.status === 'graded' ? 'Update' : 'Grade'}</button>
      {(bad || err) && <small className="field-error" role="alert">{err || `Max ${max}`}</small>}
    </form>
  );
}
