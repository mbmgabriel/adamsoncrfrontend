import { MemoryRouter } from "react-router-dom";
import Breadcrumbs, { applicationBreadcrumbs } from "../Navigation/Breadcrumbs";
import React, { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ResearcherApplicationHistory, {
  groupApplications,
  initialResearcherHistory,
} from "./ResearcherApplicationHistory";

const application = (id, accountId, name, status = 1) => ({
  id,
  created_by: accountId,
  Submitter: {
    account_id: accountId,
    name,
    email: `person${accountId}@example.com`,
  },
  title: `Research ${id}`,
  name_of_authors: "Names on submitted form",
  status_id: status,
  categoryLabel: "Publication",
  submittedDate: "Nov 28, 2026",
  created_at: "2026-11-28T10:00:00Z",
});
const applications = [
  application(1, 10, "Mia Cruz"),
  application(2, 10, "Mia Cruz", 10),
  application(3, 11, "Carlo Santos", 11),
];

function Harness({ rows = applications }) {
  const [state, setState] = useState(initialResearcherHistory);
  const [form, setForm] = useState(null);
  const researcher = rows.find(application => `account-${application.created_by}` === state.researcherId);
  const items = applicationBreadcrumbs({
    moduleLabel: 'Incentive requests',
    researcher: researcher?.Submitter.name,
    application: form?.title,
    onResearcher: () => setForm(null),
    onModule: () => { setForm(null); setState(current => ({ ...current, researcherId: null })); },
  });
  return <MemoryRouter><Breadcrumbs items={items} />{form ? <h1>{form.title} form</h1> : (
    <ResearcherApplicationHistory
      state={state}
      onStateChange={setState}
      applications={rows}
      nameColumnField="name_of_authors"
      title="Incentive Applications"
      categoryLabel="Category"
      showCreate={false}
      onSelect={setForm}
    />
  )}</MemoryRouter>;
}

test("groups by submitter account despite changing author names and keeps identical names distinct", () => {
  const rows = [
    application(1, 10, "Mia Cruz"),
    { ...application(2, 10, "Mia Cruz"), name_of_authors: "Mia and coauthors" },
    application(3, 11, "Mia Cruz"),
  ];
  const groups = groupApplications(rows, "name_of_authors");
  expect(groups).toHaveLength(2);
  expect(
    groups.find((group) => group.id === "account-10").applications,
  ).toHaveLength(2);
  expect(groups.every((group) => group.title === "Mia Cruz")).toBe(true);
});

test("searches names and email while ignoring capitalization and extra spaces", () => {
  render(<Harness />);
  const search = screen.getByRole("searchbox", {
    name: "Search by name or email",
  });
  fireEvent.change(search, { target: { value: "  mIA    CrUz " } });
  expect(screen.getByText("Mia Cruz")).toBeTruthy();
  expect(screen.queryByText("Carlo Santos")).toBeNull();
  fireEvent.change(search, { target: { value: "PERSON11@EXAMPLE.COM" } });
  expect(screen.getByText("Carlo Santos")).toBeTruthy();
  fireEvent.change(search, { target: { value: "missing researcher" } });
  expect(screen.getByText("No researchers found")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(search.value).toBe("");
  expect(
    screen.getAllByRole("button", { name: "View applications" }),
  ).toHaveLength(2);
});

test("preserves search and application status through the complete navigation flow", () => {
  render(<Harness />);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Mia" } });
  fireEvent.click(screen.getByRole("button", { name: "View applications" }));
  expect(screen.getByRole("heading", { name: "Mia Cruz" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Approved 1" }));
  expect(screen.queryByText("Research 1")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "View form" }));
  expect(screen.getByRole("heading", { name: "Research 2 form" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mia Cruz" }));
  expect(
    screen
      .getByRole("button", { name: "Approved 1" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Incentive requests" }));
  expect(screen.getByRole("searchbox").value).toBe("Mia");
});

test("preserves the researchers page after viewing applications and filters pending researchers", () => {
  const rows = Array.from({ length: 12 }, (_, index) =>
    application(
      index + 1,
      index + 1,
      `Person ${String(index + 1).padStart(2, "0")}`,
      index === 11 ? 10 : 1,
    ),
  );
  render(<Harness rows={rows} />);
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  const name = screen.getAllByRole("button", { name: "View applications" })[0];
  fireEvent.click(name);
  fireEvent.click(screen.getByRole("button", { name: "Incentive requests" }));
  expect(
    screen.getByRole("button", { name: "2" }).getAttribute("aria-current"),
  ).toBe("page");
  fireEvent.click(screen.getByRole("checkbox", { name: "Awaiting review" }));
  expect(
    screen.getByRole("button", { name: "1" }).getAttribute("aria-current"),
  ).toBe("page");
  expect(screen.queryByText("Person 12")).toBeNull();
});

test('shows status totals and per-researcher counts for the filtered list', () => {
  render(<Harness />);
  const summary = screen.getByLabelText('Application totals for listed researchers');
  const counts = () => [...summary.querySelectorAll('dd')].map(node => Number(node.textContent));
  expect(counts()).toEqual([1, 1, 1]);
  const mia = screen.getByText('Mia Cruz').closest('tr');
  expect(mia.querySelector('[data-label="Awaiting review"]').textContent).toBe('1');
  expect(mia.querySelector('[data-label="Approved"]').textContent).toBe('1');
  expect(mia.querySelector('[data-label="Rejected"]').textContent).toBe('0');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Mia' } });
  expect(counts()).toEqual([1, 1, 0]);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'No matching name' } });
  expect(counts()).toEqual([0, 0, 0]);
});
