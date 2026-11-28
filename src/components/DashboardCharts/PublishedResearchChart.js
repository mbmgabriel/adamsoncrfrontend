import React from "react";
import RequestStatusByMonthChart from "./RequestStatusByMonthChart";

export default function PublishedResearchChart(props) {
  return (
    <RequestStatusByMonthChart
      {...props}
      title="Published research"
      source="Incentive requests"
      metric="publishedResearch"
    />
  );
}
