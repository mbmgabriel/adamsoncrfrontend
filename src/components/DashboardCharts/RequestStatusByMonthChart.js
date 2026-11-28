import React from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { analyticsStyle } from "../../constants/analyticsColors";
import ChartEmptyState from "./ChartEmptyState";

const series = [
  { key: "approved", name: "Approved", color: "#16734b" },
  { key: "rejected", name: "Rejected", color: "#b54455" },
  { key: "awaitingReview", name: "Awaiting review", color: "#b57812" },
];

export default function RequestStatusByMonthChart({
  data = [],
  total = 0,
  title,
  source,
  metric,
}) {
  const description = `${title} by month. ${data.map((row) => `${row.name}: ${series.map((item) => `${item.name} ${row[item.key] || 0}`).join(", ")}`).join(". ")}`;
  return (
    <article className="dashboard-chart-card" style={analyticsStyle(metric)}>
      <header className="dashboard-chart-header">
        <div>
          <span>{source}</span>
          <h3>{title}</h3>
        </div>
        <div className="dashboard-chart-total">
          <strong>{total}</strong>
          <span>Total</span>
        </div>
      </header>
      <div className="dashboard-chart-body" role="img" aria-label={description}>
        {data.some((row) => row.value > 0) ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 12, right: 8, left: -16, bottom: 4 }}
              barGap={4}
            >
              <CartesianGrid vertical={false} stroke="#e7edf2" />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#60758a", fontSize: 12 }}
                height={34}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#718096", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: "#f4f7fa" }}
                formatter={(value, name) => [`${value} requests`, name]}
                contentStyle={{ border: "1px solid #dce4eb", borderRadius: 6 }}
              />
              <Legend
                itemSorter={null}
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
              />
              {series.map((item) => (
                <Bar
                  key={item.key}
                  name={item.name}
                  dataKey={item.key}
                  fill={item.color}
                  barSize={24}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ChartEmptyState
            title="No requests in this period"
            description="Try a wider date range to see request activity."
          />
        )}
      </div>
    </article>
  );
}
