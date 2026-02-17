"use client";

import { useEffect, useMemo, useState } from "react";

type ParameterType = "performance" | "stoppage";
type SubmissionStatus = "draft" | "submitted" | "locked";
type Tab = "parameters" | "procurement";

type ProjectParameter = {
  id: number;
  status: "active" | "disabled";
  template: {
    id: number;
    name: string;
    key: string;
    parameterType: ParameterType;
  };
};

type SubmissionValue = {
  projectParameterId: number;
  plannedValue: number | null;
  actualValue: number | null;
  executedQty: number | null;
  remainingQty: number | null;
  percentComplete: number | null;
  crewCount: number | null;
  stoppageCount: number | null;
  downtimeHoursTotal: number | null;
  isApplicable: boolean;
};

type Submission = {
  id: number;
  status: SubmissionStatus;
  submissionValues: SubmissionValue[];
};

type ProcurementItem = {
  id: number;
  itemCode: string;
  itemName: string;
  baselineDeliveryDate: string | null;
  isCritical: boolean;
};

type ProcurementUpdate = {
  procurementItemId: number;
  forecastDeliveryDate: string | null;
  status: "on_track" | "at_risk" | "delayed" | "delivered";
  expeditingStatus: "not_started" | "in_progress" | "blocked" | "escalated" | "resolved";
  openIssuesText: string | null;
  keyActionText: string | null;
  lastPeriodForecastDate: string | null;
};

type RowState = {
  projectParameterId: number;
  isApplicable: boolean;
  plannedValue: string;
  actualValue: string;
  executedQty: string;
  remainingQty: string;
  percentComplete: string;
  crewCount: string;
  stoppageCount: string;
  downtimeHoursTotal: string;
};

type ProcurementRowState = {
  procurementItemId: number;
  forecastDeliveryDate: string;
  status: "on_track" | "at_risk" | "delayed" | "delivered";
  expeditingStatus: "not_started" | "in_progress" | "blocked" | "escalated" | "resolved";
  openIssuesText: string;
  keyActionText: string;
  baselineDeliveryDate: string | null;
  lastPeriodForecastDate: string | null;
  itemCode: string;
  itemName: string;
};

function toInputValue(value: number | null | undefined) {
  return value === null || value === undefined ? "" : String(value);
}

function toNullableNumber(value: string) {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function toDateInputValue(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export default function ProjectPeriodUpdatePage({
  params
}: {
  params: { projectId: string; periodId: string };
}) {
  const { projectId, periodId } = params;

  const [activeTab, setActiveTab] = useState<Tab>("parameters");
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [parameters, setParameters] = useState<ProjectParameter[]>([]);
  const [rows, setRows] = useState<RowState[]>([]);
  const [procurementRows, setProcurementRows] = useState<ProcurementRowState[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingProcurement, setSavingProcurement] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isLocked = submission?.status === "locked";

  async function loadProcurement(submissionId: number) {
    const [itemsResponse, updatesResponse] = await Promise.all([
      fetch(`/api/projects/${projectId}/procurement-items`),
      fetch(`/api/submissions/${submissionId}/procurement-updates`)
    ]);

    const itemsJson = await itemsResponse.json();
    const updatesJson = await updatesResponse.json();

    if (!itemsResponse.ok) {
      setError(itemsJson.message ?? "Failed to load procurement items.");
      return;
    }

    if (!updatesResponse.ok) {
      setError(updatesJson.message ?? "Failed to load procurement updates.");
      return;
    }

    const items = (itemsJson.data as ProcurementItem[]) ?? [];
    const updates = (updatesJson.data as ProcurementUpdate[]) ?? [];
    const updatesByItemId = new Map(updates.map((update) => [update.procurementItemId, update]));

    const nextRows = items.map((item) => {
      const existing = updatesByItemId.get(item.id);
      return {
        procurementItemId: item.id,
        forecastDeliveryDate: toDateInputValue(existing?.forecastDeliveryDate ?? null),
        status: existing?.status ?? "on_track",
        expeditingStatus: existing?.expeditingStatus ?? "not_started",
        openIssuesText: existing?.openIssuesText ?? "",
        keyActionText: existing?.keyActionText ?? "",
        baselineDeliveryDate: item.baselineDeliveryDate,
        lastPeriodForecastDate: existing?.lastPeriodForecastDate ?? null,
        itemCode: item.itemCode,
        itemName: item.itemName
      } satisfies ProcurementRowState;
    });

    setProcurementRows(nextRows);
  }

  async function loadPage() {
    setLoading(true);
    setError("");
    setMessage("");

    const submissionResponse = await fetch(`/api/projects/${projectId}/periods/${periodId}/submission`, {
      method: "POST"
    });
    const submissionJson = await submissionResponse.json();

    if (!submissionResponse.ok) {
      setError(submissionJson.message ?? "Failed to create/load submission.");
      setLoading(false);
      return;
    }

    const loadedSubmission = submissionJson.data as Submission;

    const [projectParametersResponse, submissionDetailResponse] = await Promise.all([
      fetch(`/api/projects/${projectId}/parameters`),
      fetch(`/api/submissions/${loadedSubmission.id}`)
    ]);

    const projectParametersJson = await projectParametersResponse.json();
    const submissionDetailJson = await submissionDetailResponse.json();

    if (!projectParametersResponse.ok) {
      setError(projectParametersJson.message ?? "Failed to load project parameters.");
      setLoading(false);
      return;
    }

    if (!submissionDetailResponse.ok) {
      setError(submissionDetailJson.message ?? "Failed to load submission details.");
      setLoading(false);
      return;
    }

    const activeParameters = (projectParametersJson.data as ProjectParameter[]).filter(
      (item) => item.status === "active"
    );

    const detailedSubmission = submissionDetailJson.data as Submission;

    setSubmission(detailedSubmission);
    setParameters(activeParameters);

    const valueByProjectParameterId = new Map(
      (detailedSubmission.submissionValues ?? []).map((item) => [item.projectParameterId, item])
    );

    const initialRows = activeParameters.map((parameter) => {
      const value = valueByProjectParameterId.get(parameter.id);
      return {
        projectParameterId: parameter.id,
        isApplicable: value?.isApplicable ?? true,
        plannedValue: toInputValue(value?.plannedValue),
        actualValue: toInputValue(value?.actualValue),
        executedQty: toInputValue(value?.executedQty),
        remainingQty: toInputValue(value?.remainingQty),
        percentComplete: toInputValue(value?.percentComplete),
        crewCount: toInputValue(value?.crewCount),
        stoppageCount: toInputValue(value?.stoppageCount),
        downtimeHoursTotal: toInputValue(value?.downtimeHoursTotal)
      };
    });

    setRows(initialRows);
    await loadProcurement(detailedSubmission.id);
    setLoading(false);
  }

  useEffect(() => {
    loadPage();
  }, [projectId, periodId]);

  function updateRow(projectParameterId: number, patch: Partial<RowState>) {
    setRows((current) =>
      current.map((row) => (row.projectParameterId === projectParameterId ? { ...row, ...patch } : row))
    );
  }

  function updateProcurementRow(procurementItemId: number, patch: Partial<ProcurementRowState>) {
    setProcurementRows((current) =>
      current.map((row) => (row.procurementItemId === procurementItemId ? { ...row, ...patch } : row))
    );
  }

  async function saveDraft() {
    if (!submission) return;
    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      values: rows.map((row) => ({
        projectParameterId: row.projectParameterId,
        isApplicable: row.isApplicable,
        plannedValue: toNullableNumber(row.plannedValue),
        actualValue: toNullableNumber(row.actualValue),
        executedQty: toNullableNumber(row.executedQty),
        remainingQty: toNullableNumber(row.remainingQty),
        percentComplete: toNullableNumber(row.percentComplete),
        crewCount: toNullableNumber(row.crewCount),
        stoppageCount: toNullableNumber(row.stoppageCount),
        downtimeHoursTotal: toNullableNumber(row.downtimeHoursTotal)
      }))
    };

    const response = await fetch(`/api/submissions/${submission.id}/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const json = await response.json();

    if (!response.ok) {
      if (Array.isArray(json.errors)) {
        const details = json.errors
          .map((item: { rowIndex: number; errors: string[] }) => `Row ${item.rowIndex + 1}: ${item.errors.join(", ")}`)
          .join(" | ");
        setError(`${json.message ?? "Validation failed."} ${details}`);
      } else {
        setError(json.message ?? "Failed to save draft.");
      }
      setSaving(false);
      return;
    }

    setSubmission(json.data);
    setMessage("Draft saved.");
    setSaving(false);
  }

  async function saveProcurement() {
    if (!submission) return;
    setSavingProcurement(true);
    setError("");
    setMessage("");

    const payload = {
      updates: procurementRows.map((row) => ({
        procurementItemId: row.procurementItemId,
        forecastDeliveryDate: row.forecastDeliveryDate ? new Date(row.forecastDeliveryDate).toISOString() : null,
        status: row.status,
        expeditingStatus: row.expeditingStatus,
        openIssuesText: row.openIssuesText || null,
        keyActionText: row.keyActionText || null
      }))
    };

    const response = await fetch(`/api/submissions/${submission.id}/procurement-updates/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const json = await response.json();

    if (!response.ok) {
      if (Array.isArray(json.errors)) {
        const details = json.errors
          .map((item: { rowIndex: number; errors: string[] }) => `Row ${item.rowIndex + 1}: ${item.errors.join(", ")}`)
          .join(" | ");
        setError(`${json.message ?? "Validation failed."} ${details}`);
      } else {
        setError(json.message ?? "Failed to save procurement updates.");
      }
      setSavingProcurement(false);
      return;
    }

    setMessage("Procurement updates saved.");
    await loadProcurement(submission.id);
    setSavingProcurement(false);
  }

  async function submit() {
    if (!submission) return;
    setError("");
    setMessage("");

    const response = await fetch(`/api/submissions/${submission.id}/submit`, { method: "POST" });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to submit.");
      return;
    }

    setSubmission((current) => (current ? { ...current, status: json.data.status } : current));
    setMessage("Submission submitted.");
  }

  async function lock() {
    if (!submission) return;
    setError("");
    setMessage("");

    const response = await fetch(`/api/submissions/${submission.id}/lock`, { method: "POST" });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to lock submission.");
      return;
    }

    setSubmission((current) => (current ? { ...current, status: json.data.status } : current));
    setMessage("Submission locked.");
  }

  const parameterById = useMemo(() => new Map(parameters.map((item) => [item.id, item])), [parameters]);

  if (loading) {
    return <section className="panel">Loading...</section>;
  }

  return (
    <section>
      <div className="panel">
        <h2>
          Project {projectId} / Period {periodId} Update
        </h2>
        <p>
          Submission ID: <strong>{submission?.id}</strong> | Status: <strong>{submission?.status}</strong>
        </p>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <button type="button" onClick={() => setActiveTab("parameters")} disabled={activeTab === "parameters"}>
            Parameters
          </button>
          <button type="button" onClick={() => setActiveTab("procurement")} disabled={activeTab === "procurement"}>
            Procurement
          </button>
        </div>
        {error ? <p className="error">{error}</p> : null}
        {message ? <p className="success">{message}</p> : null}
      </div>

      {activeTab === "parameters" ? (
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Type</th>
                <th>Applicable</th>
                <th>Planned</th>
                <th>Actual</th>
                <th>Executed</th>
                <th>Remaining</th>
                <th>% Complete</th>
                <th>Crew</th>
                <th>Stoppage Count</th>
                <th>Downtime Hours</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const parameter = parameterById.get(row.projectParameterId);
                const type = parameter?.template.parameterType;
                const disabled = isLocked || !row.isApplicable;

                return (
                  <tr key={row.projectParameterId}>
                    <td>{parameter?.template.name ?? row.projectParameterId}</td>
                    <td>{type}</td>
                    <td>
                      <input
                        type="checkbox"
                        checked={row.isApplicable}
                        disabled={isLocked}
                        onChange={(e) => updateRow(row.projectParameterId, { isApplicable: e.target.checked })}
                      />
                    </td>
                    <td>
                      <input
                        value={row.plannedValue}
                        disabled={disabled}
                        onChange={(e) => updateRow(row.projectParameterId, { plannedValue: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={row.actualValue}
                        disabled={disabled}
                        onChange={(e) => updateRow(row.projectParameterId, { actualValue: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={row.executedQty}
                        disabled={disabled}
                        onChange={(e) => updateRow(row.projectParameterId, { executedQty: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={row.remainingQty}
                        disabled={disabled}
                        onChange={(e) => updateRow(row.projectParameterId, { remainingQty: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={row.percentComplete}
                        disabled={disabled}
                        onChange={(e) => updateRow(row.projectParameterId, { percentComplete: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={row.crewCount}
                        disabled={disabled || type !== "performance"}
                        onChange={(e) => updateRow(row.projectParameterId, { crewCount: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={row.stoppageCount}
                        disabled={disabled || type !== "stoppage"}
                        onChange={(e) => updateRow(row.projectParameterId, { stoppageCount: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={row.downtimeHoursTotal}
                        disabled={disabled || type !== "stoppage"}
                        onChange={(e) => updateRow(row.projectParameterId, { downtimeHoursTotal: e.target.value })}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Baseline Delivery</th>
                <th>Last Period Forecast</th>
                <th>Forecast Delivery</th>
                <th>Status</th>
                <th>Expediting</th>
                <th>Open Issues</th>
                <th>Key Action</th>
              </tr>
            </thead>
            <tbody>
              {procurementRows.map((row) => (
                <tr key={row.procurementItemId}>
                  <td>
                    <strong>{row.itemCode}</strong> - {row.itemName}
                  </td>
                  <td>{row.baselineDeliveryDate ? new Date(row.baselineDeliveryDate).toLocaleDateString() : "-"}</td>
                  <td>{row.lastPeriodForecastDate ? new Date(row.lastPeriodForecastDate).toLocaleDateString() : "-"}</td>
                  <td>
                    <input
                      type="date"
                      value={row.forecastDeliveryDate}
                      disabled={isLocked}
                      onChange={(e) =>
                        updateProcurementRow(row.procurementItemId, {
                          forecastDeliveryDate: e.target.value
                        })
                      }
                    />
                  </td>
                  <td>
                    <select
                      value={row.status}
                      disabled={isLocked}
                      onChange={(e) =>
                        updateProcurementRow(row.procurementItemId, {
                          status: e.target.value as ProcurementRowState["status"]
                        })
                      }
                    >
                      <option value="on_track">on_track</option>
                      <option value="at_risk">at_risk</option>
                      <option value="delayed">delayed</option>
                      <option value="delivered">delivered</option>
                    </select>
                  </td>
                  <td>
                    <select
                      value={row.expeditingStatus}
                      disabled={isLocked}
                      onChange={(e) =>
                        updateProcurementRow(row.procurementItemId, {
                          expeditingStatus: e.target.value as ProcurementRowState["expeditingStatus"]
                        })
                      }
                    >
                      <option value="not_started">not_started</option>
                      <option value="in_progress">in_progress</option>
                      <option value="blocked">blocked</option>
                      <option value="escalated">escalated</option>
                      <option value="resolved">resolved</option>
                    </select>
                  </td>
                  <td>
                    <textarea
                      value={row.openIssuesText}
                      disabled={isLocked}
                      onChange={(e) =>
                        updateProcurementRow(row.procurementItemId, {
                          openIssuesText: e.target.value
                        })
                      }
                    />
                  </td>
                  <td>
                    <textarea
                      value={row.keyActionText}
                      disabled={isLocked}
                      onChange={(e) =>
                        updateProcurementRow(row.procurementItemId, {
                          keyActionText: e.target.value
                        })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="panel" style={{ display: "flex", gap: 8 }}>
        {activeTab === "parameters" ? (
          <button type="button" onClick={saveDraft} disabled={isLocked || saving}>
            Save Draft
          </button>
        ) : (
          <button type="button" onClick={saveProcurement} disabled={isLocked || savingProcurement}>
            Save Procurement
          </button>
        )}
        <button type="button" onClick={submit} disabled={isLocked || submission?.status === "submitted"}>
          Submit
        </button>
        <button type="button" onClick={lock} disabled={submission?.status !== "submitted"}>
          Lock
        </button>
      </div>
    </section>
  );
}
