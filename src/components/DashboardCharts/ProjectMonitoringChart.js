import React from "react";
import { FiClipboard } from "react-icons/fi";
import ChartEmptyState from "./ChartEmptyState";
import {
  Cell,
  Label,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { analyticsStyle } from "../../constants/analyticsColors";

export default function ProjectMonitoringChart({ data = [], filtered = false }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const description = `Project monitoring. ${data.map((item) => `${item.name}: ${item.value}`).join(", ")}. Total: ${total} projects.`;
  return (
    <article
      className="dashboard-chart-card"
      style={analyticsStyle("completedProjects")}
    >
      <header className="dashboard-chart-header">
        <div>
          <span>Monitoring checklists</span>
          <h3>Project monitoring</h3>
        </div>
        <div className="dashboard-chart-total">
          <strong>{total}</strong>
          <span>Projects</span>
        </div>
      </header>
      <div className="dashboard-chart-body" role="img" aria-label={description}>
        {total > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="45%"
                innerRadius={62}
                outerRadius={92}
                paddingAngle={2}
                dataKey="value"
                stroke="#fff"
                strokeWidth={3}
              >
                {data.map((item) => (
                  <Cell key={item.name} fill={item.color} />
                ))}
                <Label
                  value={`${total} projects`}
                  position="center"
                  fill="#243b53"
                  fontSize={16}
                  fontWeight={700}
                />
              </Pie>
              <Tooltip
                formatter={(value, name) => [`${value} projects`, name]}
                contentStyle={{ border: "1px solid #dce4eb", borderRadius: 6 }}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                verticalAlign="bottom"
                formatter={(value) => (
                  <span className="dashboard-chart-legend-label">{value}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <ChartEmptyState icon={<FiClipboard />} title={filtered ? "No projects in this period" : "No monitored projects yet"}
            description={filtered ? "Try a wider date range to include more monitoring projects." : "Projects will appear here when they enter monitoring after proposal approval."} />
        )}
      </div>
    </article>
  );
}
