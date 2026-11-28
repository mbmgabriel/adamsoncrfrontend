import React from "react";
import RequestStatusByMonthChart from "./RequestStatusByMonthChart";

export default function PresentedResearchChart(props) {
  return (
    <RequestStatusByMonthChart
      {...props}
      title="Presented research"
      source="Presentation assistance"
      metric="presentedResearch"
    />
  );
}
