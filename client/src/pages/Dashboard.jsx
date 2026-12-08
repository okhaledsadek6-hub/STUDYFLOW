import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useFetch } from '../hooks.js';
import Chart from '../components/Charts.jsx';
import StateMessage from '../components/StateMessage.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const { loading, error, data, reload } = useFetch(() => api.get('/dashboard/stats'));
  return (
    <>
      <section className="welcome">
        <div>
          <p className="eyebrow">{user.role.toUpperCase()} DASHBOARD</p>
          <h1>Hello, {user.name.split(' ')[0]}.</h1>
          <p>Here is how things look right now.</p>
        </div>
      </section>
      <StateMessage loading={loading} error={error} onRetry={reload} />
      {data && (
        <>
          <section className="stats" aria-label="Key numbers">
            {data.cards.map(c => <article className="stat" key={c.key}><small>{c.label}</small><strong>{c.value}</strong></article>)}
          </section>
          <section className="charts" aria-label="Charts">
            {data.charts.map(c => <Chart key={c.key} title={c.title} type={c.type} data={c.data} />)}
          </section>
          {data.role === 'student' && (
            <section className="panel">
              <h2>Upcoming deadlines</h2>
              {data.upcoming.length === 0 ? <p className="state">Nothing due soon. Nice work!</p> : (
                <ul className="plain-list">
                  {data.upcoming.map(a => (
                    <li key={a._id}><Link to={`/courses/${a.course._id}`}>{a.title}</Link> <small>{a.course.code} - due {new Date(a.dueDate).toLocaleString()}</small></li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}
