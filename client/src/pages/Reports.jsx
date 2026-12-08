import { useState } from 'react';
import { api, qs } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useFetch } from '../hooks.js';
import Field from '../components/Field.jsx';
import StateMessage from '../components/StateMessage.jsx';

export default function Reports() {
  const { user } = useAuth();
  const [courseId, setCourseId] = useState('');
  const [msg, setMsg] = useState('');
  const courses = useFetch(() => api.get(`/courses${qs({ limit: 100, mine: user.role === 'admin' ? '' : 'true' })}`), []);

  async function download(kind, filename) {
    setMsg('');
    if (!courseId) { setMsg('Choose a course first.'); return; }
    try {
      const blob = await api.blob(`/reports/${kind}?courseId=${courseId}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setMsg(e.message); }
  }

  return (
    <>
      <div className="section-head"><div><p className="eyebrow">EXPORT</p><h1>Reports</h1></div></div>
      <StateMessage loading={courses.loading} error={courses.error} onRetry={courses.reload} />
      <section className="panel">
        <Field label="Course" as="select" value={courseId} onChange={e => setCourseId(e.target.value)}>
          <option value="">Choose a course...</option>
          {courses.data && courses.data.data.map(c => <option key={c._id} value={c._id}>{c.code} - {c.title}</option>)}
        </Field>
        <div className="form-actions">
          <button className="btn primary" onClick={() => download('grades.csv', 'grades.csv')}>Download grades (CSV)</button>
          <button className="btn primary" onClick={() => download('progress.pdf', 'progress.pdf')}>Download progress (PDF)</button>
        </div>
        <p className="message" role="alert">{msg}</p>
      </section>
    </>
  );
}
