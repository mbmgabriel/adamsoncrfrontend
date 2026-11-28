import React, { useState } from "react";
import { FiCalendar, FiCheck, FiRotateCcw, FiSliders } from "react-icons/fi";
import { monitoringToday } from "../../utils/monitoringDates";

const selectedFilter = (draft) => {
  const fields = {
    all: [],
    month: ["month"],
    quarter: ["year", "quarter"],
    range: ["from", "to"],
  }[draft.period];
  return Object.fromEntries(
    ["period", ...fields].map((field) => [field, draft[field]]),
  );
};

export default function AnalyticsPeriodFilter({
  onApply,
  loading,
  label = "All time",
  activeFilter = { period: "all" },
}) {
  const [draft, setDraft] = useState(() => {
    const today = monitoringToday();
    return {
      period: "all",
      month: today.slice(0, 7),
      year: today.slice(0, 4),
      quarter: String(Math.ceil(Number(today.slice(5, 7)) / 3)),
      from: `${today.slice(0, 7)}-01`,
      to: today,
      ...activeFilter,
    };
  });
  const [error, setError] = useState("");
  const change = (event) => {
    setDraft((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
    setError("");
  };
  const apply = (event) => {
    event.preventDefault();
    if (
      draft.period === "range" &&
      (!draft.from || !draft.to || draft.from > draft.to)
    ) {
      setError("Choose an end date on or after the start date.");
      return;
    }
    onApply(selectedFilter(draft));
  };
  const isDirty =
    JSON.stringify(selectedFilter(draft)) !== JSON.stringify(activeFilter);
  return (
    <form
      className="analytics-period-filter"
      onSubmit={apply}
      aria-label="Analytics period filter"
    >
      <div className="analytics-period-filter__header">
        <div className="analytics-period-filter__title">
          <FiSliders aria-hidden="true" />
          <h3>Filter analytics</h3>
        </div>
        <span className="analytics-period-filter__badge" aria-live="polite">
          <FiCalendar aria-hidden="true" />
          {loading ? "Updating…" : label}
        </span>
      </div>
      <div className="analytics-period-filter__fields">
        <label>
          Period
          <select name="period" value={draft.period} onChange={change}>
            <option value="all">All time</option>
            <option value="range">Date range</option>
            <option value="month">Per month</option>
            <option value="quarter">Quarterly</option>
          </select>
        </label>
        {draft.period === "month" && (
          <label>
            Month
            <input
              name="month"
              type="month"
              value={draft.month}
              onChange={change}
              required
            />
          </label>
        )}
        {draft.period === "quarter" && (
          <>
            <label>
              Year
              <input
                name="year"
                type="number"
                min="1000"
                max="9999"
                step="1"
                value={draft.year}
                onChange={change}
                required
              />
            </label>
            <label>
              Quarter
              <select name="quarter" value={draft.quarter} onChange={change}>
                <option value="1">Q1 · Jan–Mar</option>
                <option value="2">Q2 · Apr–Jun</option>
                <option value="3">Q3 · Jul–Sep</option>
                <option value="4">Q4 · Oct–Dec</option>
              </select>
            </label>
          </>
        )}
        {draft.period === "range" && (
          <>
            <label>
              From
              <input
                name="from"
                type="date"
                value={draft.from}
                max={draft.to || undefined}
                onChange={change}
                required
              />
            </label>
            <label>
              To
              <input
                name="to"
                type="date"
                value={draft.to}
                min={draft.from || undefined}
                onChange={change}
                required
              />
            </label>
          </>
        )}
        <button
          className="analytics-period-filter__apply"
          type="submit"
          disabled={loading}
        >
          <FiCheck aria-hidden="true" /> Apply
        </button>
        {draft.period !== "all" && (
          <button
            className="analytics-period-filter__reset"
            type="button"
            onClick={() => {
              setDraft((current) => ({ ...current, period: "all" }));
              setError("");
              onApply({ period: "all" });
            }}
          >
            <FiRotateCcw aria-hidden="true" /> Reset
          </button>
        )}
      </div>
      {error && (
        <p className="analytics-period-filter__error" role="alert">
          {error}
        </p>
      )}
      {isDirty && !loading && (
        <div className="analytics-period-filter__footer">
          <span className="analytics-period-filter__unsaved" role="status">
            Changes not applied
          </span>
        </div>
      )}
    </form>
  );
}
