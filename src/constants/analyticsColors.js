export const analyticsColors = {
  applicationsReviewed: { accent: "#9a5a0a", tint: "#fff5e4" },
  researchProposals: { accent: "#245bb1", tint: "#edf4ff" },
  presentedResearch: { accent: "#087d85", tint: "#e7f7f7" },
  publishedResearch: { accent: "#7044ad", tint: "#f4eeff" },
  completedProjects: { accent: "#16734b", tint: "#e9f7ef" },
};

export const analyticsStyle = (key) => ({
  "--analytics-accent": analyticsColors[key].accent,
  "--analytics-tint": analyticsColors[key].tint,
});

export const analyticsStatusColor = (name) => {
  const status = String(name).trim().toLowerCase();
  if (["approved proposal", "endorsed"].includes(status)) return "#16734b";
  if (["revised", "reevaluate", "on-going"].includes(status)) return "#b57812";
  if (["rejected", "disapproved"].includes(status)) return "#b54455";
  return "#386ec4";
};
