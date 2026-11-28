import { analyticsStyle, analyticsStatusColor } from "../../constants/analyticsColors";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ResponsiveContainer,
} from "recharts";



export default function ResearchProposalsChart({ data: sourceData = [], total = 0 }) {
  const data = sourceData.map(entry => ({ ...entry, color: analyticsStatusColor(entry.name) }));
  return (
    <article className="dashboard-chart-card" style={analyticsStyle("researchProposals")}>
      <header className="dashboard-chart-header">
        <div>
          <span>Research applications</span>
          <h3>Research proposals</h3>
        </div>
        <div className="dashboard-chart-total">
          <strong>{total}</strong>
          <span>Total</span>
        </div>
      </header>

      <div className="dashboard-chart-body" role="img" aria-label="Research proposals by status chart">
        {data.some(entry => entry.value > 0) ? <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 12, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e7edf2" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#60758a", fontSize: 12 }} />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#718096", fontSize: 11 }} />
            <Tooltip
              cursor={{ fill: "#f4f7fa" }}
              formatter={(value) => [`${value} proposals`, "Count"]}
              contentStyle={{ border: "1px solid #dce4eb", borderRadius: 6, boxShadow: "0 8px 20px rgba(24, 43, 63, 0.12)" }}
            />
            <Bar dataKey="value" barSize={44} radius={[5, 5, 0, 0]}>
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer> : <p className="dashboard-chart-empty">No records to display.</p>}
      </div>
    </article>
  );
}
