import React, { useCallback, useEffect, useMemo, useState } from "react";
import { analyticsStyle } from "../../constants/analyticsColors";
import ReviewStatusChart from "../../components/DashboardCharts/ReviewStatusChart";
import ResearchProposalsChart from "../../components/DashboardCharts/ResearchProposalsChart";
import PresentedResearchChart from "../../components/DashboardCharts/PresentedResearchChart";
import AnalyticsPeriodFilter from "../../components/DashboardCharts/AnalyticsPeriodFilter";
import ProjectMonitoringChart from "../../components/DashboardCharts/ProjectMonitoringChart";
import PublishedResearchChart from "../../components/DashboardCharts/PublishedResearchChart";
import DashboardAPI from "../../api/DashboardAPI";
import MainContainer from "../../components/Layout/MainContainer";
import CardCustom from "../../components/Card/CardCustom";
import {
  MdAssignmentAdd,
  MdCoPresent,
  MdMenuBook,
  MdOutlineRateReview,
  MdOutlineScience,
  MdOutlineChecklist,
} from "react-icons/md";
import { FaFileCircleCheck } from "react-icons/fa6";
import { FaChalkboardTeacher } from "react-icons/fa";
import { HiGiftTop, HiUserGroup } from "react-icons/hi2";
import Notifications from "../../components/Notifications/NotificationFeed";
import { useHistory } from "react-router-dom";
import { toast } from "react-toastify";

import { useSiteContent } from '../../context/SiteContentContext';
import SiteAnnouncements from '../../components/SiteContent/SiteAnnouncements';

function Dashboard() {
  const announcements = useSiteContent().filter(row => row.kind === 'announcement');
  const history = useHistory();
  const role_id = localStorage.getItem("role_id");
  const roleName = (localStorage.getItem("role") || "").toLowerCase();
  const isResearcherRole = roleName.includes("researcher");
  const isApprovalRole = ["coordinator", "chairperson", "department chair", "dean"]
    .some((role) => roleName.includes(role));
  const isUrbRole = ["university review board", "urb reviewer", "urb member"]
    .some((role) => roleName.includes(role)) || roleName === "urb";
  const isCrdRole = role_id === "6" || role_id === "8" ||
    ["crd staff", "director", "executive director"].some((role) => roleName.includes(role));
  const isCrdDirectorRole = roleName.includes("director");
  const defaultCardContent = [
    {
      icon: <MdAssignmentAdd />,
      title: "Write your new research proposals.",
      footer: "New Research Application",
      path: "/new-research-application",
    },
    {
      icon: <FaFileCircleCheck />,
      title: "Have your completed research cleared.",
      footer: "Revised Research Proposals",
      path: "/research-application-review",
    },
    {
      icon: <FaChalkboardTeacher />,
      title: "Ask Research Presentation Assistance.",
      footer: "Research Paper Presentation Request for Assistance Application",
      path: "/research-presentation-assistance",
    },
    {
      icon: <HiGiftTop />,
      title: "Request assistance for your research paper presentation.",
      footer: "Request for Incentive Form",
      path: "/research-incentive-request",
      isVisible: role_id !== "6" && role_id !== "8",
    },
    {
      icon: <HiUserGroup />,
      title: "View Research Review Board",
      footer: "Research Review Board",
      path: "/urb-review",
      isVisible: role_id === "6" || role_id === "8",
    },
  ];

  const approvalCardContent = [
    {
      icon: <FaFileCircleCheck />,
      title: "View new research proposals.",
      footer: "New Research Applications",
      path: "/research-application-review",
    },
    {
      icon: <MdOutlineRateReview />,
      title: "Recheck submitted revised proposals.",
      footer: "Revised Research Proposals",
      path: "/research-application-review",
    },
    {
      icon: <MdOutlineScience />,
      title: "View research proposal application status.",
      footer: "Research Application Status",
      path: "/research",
    },
    {
      icon: <MdMenuBook />,
      title: "View presented and/or published researches.",
      footer: "Presented/Published Researches",
      isVisible: false, // Temporarily hidden while under development.
      onClick: () => toast.info("Research presentation and publication is under development."),
    },
  ];

  const crdCardContent = [
    {
      icon: <FaFileCircleCheck />,
      title: "View endorsed research proposals.",
      footer: "New Research Applications",
      path: "/research-application-review",
    },
    {
      icon: <MdOutlineScience />,
      title: "View research status.",
      footer: "Research Status",
      path: "/research",
    },
    {
      icon: <MdCoPresent />,
      title: "View presented and/or published researches.",
      footer: "Presented/Published Researches",
      isVisible: false, // Temporarily hidden while under development.
      onClick: () => toast.info("Research presentation and publication is under development."),
    },
    {
      icon: <HiUserGroup />,
      title: "View Research Review Board.",
      footer: "Research Review Board",
      path: "/urb-review",
      isVisible: role_id === "6" || roleName.includes("crd staff"),
    },
    {
      icon: <FaChalkboardTeacher />,
      title: "Review submitted presentation assistance requests.",
      footer: "Presentation Assistance Requests for Approval",
      path: "/research-presentation-assistance-review",
      isVisible: isCrdDirectorRole,
    },
    {
      icon: <HiGiftTop />,
      title: "Review submitted incentive applications.",
      footer: "Incentive Applications for Approval",
      path: "/research-incentive-review",
      isVisible: isCrdDirectorRole,
    },
  ];

  const urbCardContent = [
    {
      icon: <FaFileCircleCheck />,
      title: "View new research proposals for review.",
      footer: "New Research Applications",
      path: "/research-application-review",
    },
    {
      icon: <MdOutlineRateReview />,
      title: "View all reviewed proposals.",
      footer: "Reviewed Research Proposals",
      path: "/research-application-review",
    },
  ];

  const cardContent = isUrbRole
    ? urbCardContent
    : isCrdRole
      ? crdCardContent
      : isApprovalRole
        ? approvalCardContent
        : defaultCardContent;

  const quickActions = cardContent.filter(item => item.isVisible !== false);
  if ([2, 6, 7].includes(Number(role_id))) {
    quickActions.splice(2, 0, {
      icon: <MdOutlineChecklist />,
      title: "Track approved research, requirements, and project progress.",
      footer: "Project monitoring",
      path: "/project-monitoring",
    });
  }

  const showAnalytics = !isResearcherRole && roleName !== "administrator" && !["1", "2"].includes(role_id);
  const analyticsApi = useMemo(() => new DashboardAPI(), []);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsFilter, setAnalyticsFilter] = useState({ period: "all" });
  const [analyticsError, setAnalyticsError] = useState("");
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsAttempt, setAnalyticsAttempt] = useState(0);
  const retryAnalytics = useCallback(() => setAnalyticsAttempt(value => value + 1), []);
  useEffect(() => {
    if (!showAnalytics) return;
    let active = true;
    setAnalyticsLoading(true);
    setAnalyticsError("");
    analyticsApi.analytics(analyticsFilter).then(response => {
      if (!active) return;
      if (!response.ok) {
        setAnalytics(null);
        setAnalyticsError("Analytics could not be loaded. Please try again.");
      } else setAnalytics(response.data);
    }).catch(() => {
      if (!active) return;
      setAnalytics(null);
      setAnalyticsError("Analytics could not be loaded. Please try again.");
    }).finally(() => { if (active) setAnalyticsLoading(false); });
    return () => { active = false; };
  }, [analyticsApi, showAnalytics, analyticsAttempt, analyticsFilter]);
  const analyticsSummary = [
    { label: "Applications reviewed", key: "applicationsReviewed", description: "Ongoing research proposal applications", icon: <MdOutlineRateReview /> },
    { label: "Research proposals", key: "researchProposals", description: "Total research applications", icon: <MdOutlineScience /> },
    { label: "Presented research", key: "presentedResearch", description: "Submitted presentation assistance requests", icon: <MdCoPresent /> },
    { label: "Published research", key: "publishedResearch", description: "Submitted incentive requests", icon: <MdMenuBook /> },
    { label: "Completed projects", key: "completedProjects", description: "Projects with all applicable monitoring requirements complete", icon: <MdOutlineChecklist /> },
  ];

  return (
    <MainContainer activeHeader={"Home"}>
      <div className="home">
        <SiteAnnouncements announcements={announcements} />
        <section className="dashboard-actions">
          <div className="dashboard-section-heading">
            <span>Workspace</span>
            <h2>Quick actions</h2>
          </div>
          <div className="card-holder">
            {quickActions.map((item, index) => (
              <CardCustom
                key={index}
                icon={item.icon}
                title={item.title}
                footer={item.footer}
                path={item.onClick || (() => history.push(item.path))}
                isVisible={item.isVisible ?? true}
              />
            ))}
          </div>
        </section>
        <div className="center notification-holder">
          <Notifications />
        </div>
        {showAnalytics && (
          <section className="graph-containers dashboard-analytics" aria-busy={analyticsLoading}>
            <div className="dashboard-analytics-header">
              <div>
                <div className="dashboard-analytics-eyebrow">Analytics overview</div>
                <h2>Research activity</h2>
              </div>
              {analytics && <div className="dashboard-analytics-date">{analytics.scope} · Updated {new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" }).format(new Date(analytics.updatedAt))}</div>}
            </div>

            <AnalyticsPeriodFilter onApply={setAnalyticsFilter} loading={analyticsLoading} activeFilter={analyticsFilter} label={analytics?.period?.label || (analyticsError ? "Unavailable" : "All time")} />
            {analyticsError && <div className="dashboard-analytics-error" role="alert">{analyticsError} <button type="button" onClick={retryAnalytics}>Retry</button></div>}
            <div className="dashboard-kpi-grid">
              {analyticsSummary.map((item) => (
                <div className="dashboard-kpi" key={item.label} title={item.description} style={analyticsStyle(item.key)}>
                  <span className="dashboard-kpi-icon" aria-hidden="true">{item.icon}</span>
                  <div>
                    <strong>{analyticsLoading ? "…" : analytics?.totals?.[item.key] ?? "—"}</strong>
                    <span>{item.label}</span>
                  </div>
                </div>
              ))}
            </div>

            {analytics && !analyticsLoading && <div className="dashboard-chart-grid">
              <ReviewStatusChart data={analytics.charts.reviewStatus} total={analytics.totals.applicationsReviewed} />
              <ResearchProposalsChart data={analytics.charts.proposals} total={analytics.totals.researchProposals} />
              <PresentedResearchChart data={analytics.charts.presented} total={analytics.totals.presentedResearch} />
              <PublishedResearchChart data={analytics.charts.published} total={analytics.totals.publishedResearch} />
              <ProjectMonitoringChart data={analytics.charts.monitoring} filtered={Boolean(analytics.period && analytics.period.type !== "all")} />
            </div>}
          </section>
        )}
      </div>
    </MainContainer>
  );
}

export default Dashboard;
