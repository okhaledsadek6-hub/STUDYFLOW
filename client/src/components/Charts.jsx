import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';

const COLORS = ['#37d39a', '#5aa9ff', '#f2bd56', '#ff8a8a', '#b48cff', '#6fe0e0'];
const AXIS = { stroke: '#91a9b4', fontSize: 12 };

// Chart plus a visually hidden data table so screen readers get the same numbers.
export default function Chart({ title, type, data }) {
  const empty = !data || data.length === 0;
  return (
    <figure className="chart-card">
      <figcaption>{title}</figcaption>
      {empty ? <p className="state">No data yet.</p> : (
        <>
          <div className="chart-box" role="img" aria-label={`${title}: ${data.map(d => `${d.name} ${d.value}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height={240}>
              {type === 'pie' ? (
                <PieChart>
                  <Pie data={data} dataKey="value" nameKey="name" innerRadius={45} outerRadius={85} paddingAngle={2}>
                    {data.map((d, i) => <Cell key={d.name} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip /><Legend />
                </PieChart>
              ) : type === 'line' ? (
                <LineChart data={data}>
                  <CartesianGrid stroke="#233b4b" strokeDasharray="3 3" />
                  <XAxis dataKey="name" {...AXIS} /><YAxis allowDecimals={false} {...AXIS} /><Tooltip />
                  <Line type="monotone" dataKey="value" stroke="#37d39a" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              ) : (
                <BarChart data={data}>
                  <CartesianGrid stroke="#233b4b" strokeDasharray="3 3" />
                  <XAxis dataKey="name" {...AXIS} /><YAxis allowDecimals={false} {...AXIS} /><Tooltip />
                  <Bar dataKey="value" fill="#37d39a" radius={[4, 4, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>{title}</caption>
            <thead><tr><th>Label</th><th>Value</th></tr></thead>
            <tbody>{data.map(d => <tr key={d.name}><td>{d.name}</td><td>{d.value}</td></tr>)}</tbody>
          </table>
        </>
      )}
    </figure>
  );
}
