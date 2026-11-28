import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import Dashboard from "./Dashboard";
import AnalyticsPeriodFilter from "../../components/DashboardCharts/AnalyticsPeriodFilter";

const mockAnalytics = jest.fn();
jest.mock(
  "../../api/DashboardAPI",
  () =>
    class {
      analytics = (...args) => mockAnalytics(...args);
    },
);
jest.mock("../../components/Layout/MainContainer", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("../../components/Card/CardCustom", () => () => null);
jest.mock("../../components/Notifications/NotificationFeed", () => () => null);
jest.mock("../../context/SiteContentContext", () => ({
  useSiteContent: () => [],
}));
jest.mock("../../components/SiteContent/SiteAnnouncements", () => () => null);
jest.mock("react-router-dom", () => ({
  useHistory: () => ({ push: jest.fn() }),
}));
jest.mock("../../components/DashboardCharts/ReviewStatusChart", () => ({total}) => <div>Review chart {total}</div>);
jest.mock("../../components/DashboardCharts/ResearchProposalsChart", () => ({total}) => <div>Proposal chart {total}</div>);
jest.mock("../../components/DashboardCharts/PresentedResearchChart", () => ({total}) => <div>Presentation chart {total}</div>);
jest.mock("../../components/DashboardCharts/PublishedResearchChart", () => ({total}) => <div>Publication chart {total}</div>);
jest.mock("../../components/DashboardCharts/ProjectMonitoringChart", () => ({ data = [] }) => <div>Monitoring chart {data.reduce((sum, row) => sum + row.value, 0)}</div>);

beforeEach(() => {
  localStorage.setItem("role_id", "6");
  localStorage.setItem("role", "CRD staff");
  mockAnalytics.mockReset();
});
afterEach(() => localStorage.clear());
const response = {
  ok: true,
  data: {
    totals: {
      researchProposals: 14,
      applicationsReviewed: 9,
      presentedResearch: 4,
      publishedResearch: 3,
      completedProjects: 2,
    },
    charts: { monitoring: [{ name: "Completed", value: 2 }, { name: "In progress", value: 3 }] },
    scope: "All researchers",
    updatedAt: "2026-11-28T12:00:00Z",
  },
};

test("shows five live metrics and supplies the same totals to the charts", async () => {
  mockAnalytics.mockResolvedValue(response);
  render(<Dashboard />);
  await screen.findByText("Publication chart 3");
  for (const [label, value] of [
    ["Research proposals", 14],
    ["Applications reviewed", 9],
    ["Presented research", 4],
    ["Published research", 3],
    ["Completed projects", 2],
  ]) {
    expect(
      screen.getByText(label).parentElement.querySelector("strong").textContent,
    ).toBe(String(value));
  }
  expect(screen.getByText("Review chart 9")).toBeTruthy();
  expect(screen.getByText("Monitoring chart 5")).toBeTruthy();
  expect(screen.queryByText("Updated Jan 28, 2024")).toBeNull();
});

test("shows a retry on failure and recovers with genuine zero totals", async () => {
  mockAnalytics.mockResolvedValueOnce({ ok: false });
  render(<Dashboard />);
  await screen.findByRole("alert");
  expect(
    screen.getByText("Research proposals").parentElement.querySelector("strong")
      .textContent,
  ).toBe("—");
  mockAnalytics.mockResolvedValueOnce({
    ...response,
    data: {
      ...response.data,
      totals: Object.fromEntries(
        Object.keys(response.data.totals).map((key) => [key, 0]),
      ),
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() =>
    expect(
      screen
        .getByText("Research proposals")
        .parentElement.querySelector("strong").textContent,
    ).toBe("0"),
  );
});

test("keeps the researcher dashboard’s existing analytics visibility", () => {
  localStorage.setItem("role_id", "2");
  localStorage.setItem("role", "Researcher");
  render(<Dashboard />);
  expect(screen.queryByText("Analytics overview")).toBeNull();
  expect(mockAnalytics).not.toHaveBeenCalled();
});

test.each([
  ['month', [['Month', '2026-11']], { period: 'month', month: '2026-11' }],
  ['quarter', [['Year', '2026'], ['Quarter', '4']], { period: 'quarter', year: '2026', quarter: '4' }],
  ['range', [['From', '2026-11-01'], ['To', '2026-11-30']], { period: 'range', from: '2026-11-01', to: '2026-11-30' }],
])('applies the %s filter to the analytics request and resets to all time', async (period, fields, expected) => {
  mockAnalytics.mockResolvedValue(response);
  render(<Dashboard />);
  await screen.findByText('Monitoring chart 5');
  fireEvent.change(screen.getByLabelText('Period'), { target: { value: period } });
  for (const [label, value] of fields) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  expect(mockAnalytics).toHaveBeenCalledTimes(1);
  fireEvent.submit(screen.getByRole('form', { name: 'Analytics period filter' }));
  await waitFor(() => expect(mockAnalytics).toHaveBeenLastCalledWith(expected));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Apply' }).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(mockAnalytics).toHaveBeenLastCalledWith({ period: 'all' }));
});

test('rejects a reversed date range before requesting analytics', async () => {
  mockAnalytics.mockResolvedValue(response);
  render(<Dashboard />);
  await screen.findByText('Monitoring chart 5');
  fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'range' } });
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-01' } });
  fireEvent.submit(screen.getByRole('form', { name: 'Analytics period filter' }));
  expect(screen.getByRole('alert').textContent).toContain('end date on or after');
  expect(mockAnalytics).toHaveBeenCalledTimes(1);
});

test('distinguishes the applied period from draft filter changes', () => {
  const onApply = jest.fn();
  const { rerender } = render(<AnalyticsPeriodFilter onApply={onApply} activeFilter={{ period: 'month', month: '2026-11' }} label="November 2026" />);
  fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'all' } });
  expect(screen.getByText('November 2026')).toBeTruthy();
  expect(screen.getByText('Changes not applied')).toBeTruthy();
  fireEvent.submit(screen.getByRole('form', { name: 'Analytics period filter' }));
  expect(onApply).toHaveBeenCalledWith({ period: 'all' });
  rerender(<AnalyticsPeriodFilter onApply={onApply} activeFilter={{ period: 'all' }} label="All time" />);
  expect(screen.queryByText('Changes not applied')).toBeNull();
});
