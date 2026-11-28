import React from "react";
import { FiArrowRight, FiSearch, FiX } from "react-icons/fi";
import ApplicationHistory from "./ApplicationHistory";
import { sortApplicationsNewestFirst } from "../../utils/sortApplications";

export const initialResearcherHistory = {
  query: "",
  pendingOnly: false,
  researcherId: null,
  groupPage: 1,
  applicationPage: 1,
  status: "all",
};

export const submitterKey = (application) => {
  const accountId = application.Submitter?.account_id ?? application.created_by;
  return accountId == null
    ? `application-${application.id}`
    : `account-${accountId}`;
};

const normalizeSearch = (value) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
const statusOf = (application) => {
  const status = Number(application.reviewStatusId ?? application.status_id);
  if (status === 10) return "approved";
  if (status === 11) return "rejected";
  return "pending";
};
const submittedAt = (application) =>
  application.created_at ||
  application.createdAt ||
  application.submission_date ||
  application.submitted_date;

export function groupApplications(applications, nameField) {
  const groups = new Map();
  for (const application of sortApplicationsNewestFirst(
    applications,
    submittedAt,
  )) {
    const key = submitterKey(application);
    if (!groups.has(key))
      groups.set(key, {
        id: key,
        title:
          application.Submitter?.name ||
          application[nameField] ||
          "Researcher name unavailable",
        email: application.Submitter?.email || application.email_address || "",
        applications: [],
        pending: 0,
        approved: 0,
        rejected: 0,
        submittedDate: application.submittedDate,
        latest: submittedAt(application),
      });
    const group = groups.get(key);
    group.applications.push(application);
    group[statusOf(application)]++;
  }
  return [...groups.values()].sort(
    (a, b) =>
      Number(b.pending > 0) - Number(a.pending > 0) ||
      (Date.parse(b.latest) || 0) - (Date.parse(a.latest) || 0) ||
      a.title.localeCompare(b.title),
  );
}

export default function ResearcherApplicationHistory({
  applications,
  state,
  onStateChange,
  categoryLabel,
  ...props
}) {
  const update = (patch) =>
    onStateChange((current) => ({ ...current, ...patch }));
  const groups = groupApplications(applications, props.nameColumnField);
  const selected = groups.find((group) => group.id === state.researcherId);
  const query = normalizeSearch(state.query);
  const filteredGroups = groups.filter(
    (group) =>
      normalizeSearch(`${group.title} ${group.email}`).includes(query) &&
      (!state.pendingOnly || group.pending > 0),
  );
  const statuses = [
    ["all", "All"],
    ["pending", "Awaiting review"],
    ["approved", "Approved"],
    ["rejected", "Rejected"],
  ];

  if (selected) {
    const filteredApplications = selected.applications.filter(
      (application) =>
        state.status === "all" || statusOf(application) === state.status,
    );
    return (
      <ApplicationHistory
        {...props}
        applications={filteredApplications}
        title={selected.title}
        description={selected.email}
        tableTitle="Applications"
        tableDescription={`${selected.applications.length} submitted ${selected.applications.length === 1 ? "application" : "applications"}`}
        currentPage={state.applicationPage}
        onPageChange={(applicationPage) => update({ applicationPage })}
        onSelect={props.onSelect}
        showEmptyCreate={false}
        emptyTitle="No applications match this status"
        emptyMessage="Choose another status to see this researcher’s submissions."
        layoutClass="researcher-history"
        columns={[
          {
            label: "Research title",
            render: (application) => (
              <span className="application-history__cell-text application-history__cell-text--title">
                {application.title}
              </span>
            ),
          },
          {
            label: categoryLabel,
            render: (application) => application.categoryLabel || "—",
          },
          {
            label: "Submitted",
            render: (application) => application.submittedDate,
          },
          {
            label: "Status",
            render: (application) => (
              <span
                className={`application-history__status application-history__status--${statusOf(application) === "pending" ? "ongoing" : statusOf(application)}`}
              >
                {statuses.find(([key]) => key === statusOf(application))[1]}
              </span>
            ),
          },
          {
            label: "Actions",
            render: (application) => (
              <div className="researcher-history__actions">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    props.onSelect(application);
                  }}
                >
                  View form <FiArrowRight aria-hidden="true" />
                </button>
                {props.onPrint && (
                  <button
                    className="application-history__print-button"
                    type="button"
                    disabled={!props.canPrint(application)}
                    title={
                      props.canPrint(application)
                        ? "Print approved form"
                        : "Printing is available after approval"
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      props.onPrint(application);
                    }}
                  >
                    Print
                  </button>
                )}
              </div>
            ),
          },
        ]}
        toolbar={
          <div
            className="researcher-history__filters"
            aria-label="Application status"
          >
            {statuses.map(([value, label]) => (
              <button
                type="button"
                key={value}
                aria-pressed={state.status === value}
                onClick={() => update({ status: value, applicationPage: 1 })}
              >
                {label}{" "}
                <span>
                  {
                    selected.applications.filter(
                      (application) =>
                        value === "all" || statusOf(application) === value,
                    ).length
                  }
                </span>
              </button>
            ))}
          </div>
        }
      />
    );
  }

  return (
    <ApplicationHistory
      {...props}
      applications={filteredGroups}
      tableTitle="Researchers"
      tableDescription="Select a researcher to see their submitted applications."
      countLabel="researchers"
      currentPage={state.groupPage}
      onPageChange={(groupPage) => update({ groupPage })}
      onSelect={(group) =>
        update({ researcherId: group.id, applicationPage: 1, status: "all" })
      }
      onPrint={undefined}
      actionLabel="View applications for"
      layoutClass="researcher-history"
      showEmptyCreate={groups.length === 0}
      emptyTitle={
        groups.length ? "No researchers found" : "No submitted applications yet"
      }
      emptyMessage={
        groups.length
          ? "Try another name or email, or clear your filters."
          : props.emptyMessage
      }
      columns={[
        {
          label: "Researcher",
          render: (group) => (
            <div className="researcher-history__identity">
              <strong>{group.title}</strong>
              {group.email && <span>{group.email}</span>}
            </div>
          ),
        },
        { label: "Applications", render: (group) => group.applications.length },
        {
          label: "Awaiting review",
          render: (group) =>
            group.pending ? (
              <span className="application-history__status application-history__status--ongoing">
                {group.pending}
              </span>
            ) : (
              "0"
            ),
        },
        {
          label: "Approved",
          render: (group) => (
            <span className="application-history__status application-history__status--approved">
              {group.approved}
            </span>
          ),
        },
        {
          label: "Rejected",
          render: (group) => (
            <span className="application-history__status application-history__status--rejected">
              {group.rejected}
            </span>
          ),
        },
        { label: "Latest submission", render: (group) => group.submittedDate },
        {
          label: "Actions",
          render: (group) => (
            <div className="researcher-history__actions">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  update({
                    researcherId: group.id,
                    applicationPage: 1,
                    status: "all",
                  });
                }}
              >
                View applications <FiArrowRight aria-hidden="true" />
              </button>
            </div>
          ),
        },
      ]}
      toolbar={
        <>
          <dl
            className="researcher-history__summary"
            aria-label="Application totals for listed researchers"
            aria-live="polite"
          >
            {[
              ["pending", "Awaiting review"],
              ["approved", "Approved"],
              ["rejected", "Rejected"],
            ].map(([key, label]) => (
              <div
                key={key}
                className={`researcher-history__summary-item researcher-history__summary-item--${key}`}
              >
                <dt>{label}</dt>
                <dd>
                  {props.isLoading
                    ? "…"
                    : props.errorMessage
                      ? "—"
                      : filteredGroups.reduce(
                          (total, group) => total + group[key],
                          0,
                        )}
                </dd>
              </div>
            ))}
          </dl>
          <div className="researcher-history__toolbar">
            <div className="researcher-history__search">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                aria-label="Search by name or email"
                placeholder="Search by name or email"
                value={state.query}
                onChange={(event) =>
                  update({ query: event.target.value, groupPage: 1 })
                }
              />
              {state.query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => update({ query: "", groupPage: 1 })}
                >
                  <FiX aria-hidden="true" />
                </button>
              )}
            </div>
            <label className="researcher-history__pending">
              <input
                type="checkbox"
                checked={state.pendingOnly}
                onChange={(event) =>
                  update({ pendingOnly: event.target.checked, groupPage: 1 })
                }
              />
              Awaiting review
            </label>
          </div>
        </>
      }
    />
  );
}
