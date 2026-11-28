import React from "react";
import { FiBarChart2 } from "react-icons/fi";

export default function ChartEmptyState({
  title,
  description,
  icon = <FiBarChart2 />,
}) {
  return (
    <div className="dashboard-chart-empty-state">
      <span className="dashboard-chart-empty-state__icon" aria-hidden="true">
        {icon}
      </span>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}
