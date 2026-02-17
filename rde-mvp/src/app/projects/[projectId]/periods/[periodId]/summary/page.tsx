"use client";

import { useEffect, useMemo, useState } from "react";

type SubmissionValue = {
  projectParameterId: number;
  actualValue: number | null;
  executedQty: number | null;
  remainingQty: number | null;
  crewCount: number | null;
  stoppageCount: number | null;
  downtimeHoursTotal: number | null;
  isApplicable: boolean;
  projectParameter: {
    template: {
      name: string;
      key: string;
      parameterType: "performance" | "stoppage";
    };
  };
};

type SubmissionDetail = {
  id: number;
  status: "draft" | "submitted" | "locked";
  period: {
    id: number;
    name: string;
    startDate: string;
    programId: number;
  };
  submissionValues: SubmissionValue[];
};

type Period = {
  id: number;
  name: string;
  startDate: string;
};

type ProcurementItem = {
  id: number;
  itemCode: string;
  itemName: string;
  isCritical: boolean;
};

type ProcurementUpdate = {
  procurementItemId: number;
  forecastDeliveryDate: string | null;
  status: "on_track" | "at_risk" | "delayed" | "delivered";
  expeditingStatus: string;
};

function delta(current: number | null, previous: number | null) {
  if (current === null || previous === null) return null;
  return current - previous;
}

function formatNumber(value: number | null) {
  return value === null ? "-" : String(value);
}

function formatDelta(value: number | null) {
  if (value === null) return "-";
  if (value > 0) return `+${value}`;
  return String(value);
}

function daysBetween(current: string | null, previous: string | null) {
  if (!current || !previous) return null;
  const c = new Date(current);
  const p = new Date(previous);
  if (Number.isNaN(c.getTime()) || Number.isNaN(p.getTime())) return null;
  return Math.round((c.getTime() - p.getTime()) / (24 * 60 * 60 * 1000));
}

export default function ProjectPeriodSummaryPage({
  params
}: {
  params: { projectId: string; periodId: string };
}) {
  const { projectId, periodId } = params;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [currentSubmission, setCurrentSubmission] = useState<SubmissionDetail | null>(null);
  const [previousSubmission, setPreviousSubmission] = useState<SubmissionDetail | null>(null);
  const [currentProcurement, setCurrentProcurement] = useState<ProcurementUpdate[]>([]);
  const [previousProcurement, setPreviousProcurement] = useState<ProcurementUpdate[]>([]);
  const [criticalItems, setCriticalItems] = useState<ProcurementItem[]>([]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      setMessage("");

      const ensureCurrent = await fetch(`/api/projects/${projectId}/periods/${periodId}/submission`, { method: "POST" });
      const ensureJson = await ensureCurrent.json();
      if (!ensureCurrent.ok) {
        setError(ensureJson.message ?? "Failed to create/load current submission.");
        setLoading(false);
        return;
      }

      const currentId = ensureJson.data.id as number;

      const currentSubmissionRes = await fetch(`/api/submissions/${currentId}`);
      const currentSubmissionJson = await currentSubmissionRes.json();
      if (!currentSubmissionRes.ok) {
        setError(currentSubmissionJson.message ?? "Failed to load current submission details.");
        setLoading(false);
        return;
      }

      const current = currentSubmissionJson.data as SubmissionDetail;
      setCurrentSubmission(current);

      const [periodsRes, criticalItemsRes, currentProcRes] = await Promise.all([
        fetch(`/api/programs/${current.period.programId}/periods`),
        fetch(`/api/projects/${projectId}/procurement-items`),
        fetch(`/api/submissions/${current.id}/procurement-updates`)
      ]);

      const periodsJson = await periodsRes.json();
      const criticalItemsJson = await criticalItemsRes.json();
      const currentProcJson = await currentProcRes.json();

      if (!periodsRes.ok) {
        setError(periodsJson.message ?? "Failed to load periods.");
        setLoading(false);
        return;
      }

      if (!criticalItemsRes.ok) {
        setError(criticalItemsJson.message ?? "Failed to load critical procurement items.");
        setLoading(false);
        return;
      }

      if (!currentProcRes.ok) {
        setError(currentProcJson.message ?? "Failed to load current procurement updates.");
        setLoading(false);
        return;
      }

      const periods = (periodsJson.data as Period[]).sort(
        (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      );
      const currentIndex = periods.findIndex((item) => item.id === current.period.id);
      const previousPeriod = currentIndex > 0 ? periods[currentIndex - 1] : null;

      setCriticalItems((criticalItemsJson.data as ProcurementItem[]) ?? []);
      setCurrentProcurement((currentProcJson.data as ProcurementUpdate[]) ?? []);

      if (!previousPeriod) {
        setMessage("No previous period found. Showing current period values only.");
        setPreviousSubmission(null);
        setPreviousProcurement([]);
        setLoading(false);
        return;
      }

      const previousSubmissionLookupRes = await fetch(
        `/api/projects/${projectId}/periods/${previousPeriod.id}/submission`
      );
      const previousSubmissionLookupJson = await previousSubmissionLookupRes.json();

      if (!previousSubmissionLookupRes.ok) {
        setError(previousSubmissionLookupJson.message ?? "Failed to load previous period submission.");
        setLoading(false);
        return;
      }

      const previousBasic = previousSubmissionLookupJson.data as { id: number } | null;

      if (!previousBasic) {
        setMessage("Previous period exists but has no submission yet.");
        setPreviousSubmission(null);
        setPreviousProcurement([]);
        setLoading(false);
        return;
      }

      const [previousSubmissionRes, previousProcRes] = await Promise.all([
        fetch(`/api/submissions/${previousBasic.id}`),
        fetch(`/api/submissions/${previousBasic.id}/procurement-updates`)
      ]);

      const previousSubmissionJson = await previousSubmissionRes.json();
      const previousProcJson = await previousProcRes.json();

      if (!previousSubmissionRes.ok) {
        setError(previousSubmissionJson.message ?? "Failed to load previous submission details.");
        setLoading(false);
        return;
      }

      if (!previousProcRes.ok) {
        setError(previousProcJson.message ?? "Failed to load previous procurement updates.");
        setLoading(false);
        return;
      }

      setPreviousSubmission(previousSubmissionJson.data as SubmissionDetail);
      setPreviousProcurement((previousProcJson.data as ProcurementUpdate[]) ?? []);
      setLoading(false);
    }

    load();
  }, [projectId, periodId]);

  const previousValueByParameterId = useMemo(
    () => new Map((previousSubmission?.submissionValues ?? []).map((item) => [item.projectParameterId, item])),
    [previousSubmission]
  );

  const currentProcByItem = useMemo(
    () => new Map(currentProcurement.map((item) => [item.procurementItemId, item])),
    [currentProcurement]
  );

  const previousProcByItem = useMemo(
    () => new Map(previousProcurement.map((item) => [item.procurementItemId, item])),
    [previousProcurement]
  );

  if (loading) return <section className="panel">Loading summary...</section>;

  if (error) {
    return (
      <section className="panel">
        <h2>Project {projectId} / Period {periodId} Summary</h2>
        <p className="error">{error}</p>
      </section>
    );
  }

  return (
    <section>
      <div className="panel">
        <h2>Project {projectId} / Period {periodId} Summary</h2>
        <p>
          Current submission status: <strong>{currentSubmission?.status}</strong>
        </p>
        {message ? <p>{message}</p> : null}
      </div>

      <div className="panel">
        <h3>Parameter Comparison (Current vs Previous)</h3>
        <table>
          <thead>
            <tr>
              <th>Parameter</th>
              <th>Type</th>
              <th>Actual (C / P / Δ)</th>
              <th>Executed (C / P / Δ)</th>
              <th>Remaining (C / P / Δ)</th>
              <th>Crew (C / P / Δ)</th>
              <th>Stoppage (C / P / Δ)</th>
              <th>Downtime (C / P / Δ)</th>
              <th>Flags</th>
            </tr>
          </thead>
          <tbody>
            {(currentSubmission?.submissionValues ?? []).map((current) => {
              const previous = previousValueByParameterId.get(current.projectParameterId);
              const missingCurrent =
                current.actualValue === null &&
                current.executedQty === null &&
                current.remainingQty === null &&
                current.crewCount === null &&
                current.stoppageCount === null &&
                current.downtimeHoursTotal === null;

              const missingPrevious = !previous;

              return (
                <tr key={current.projectParameterId}>
                  <td>{current.projectParameter.template.name}</td>
                  <td>{current.projectParameter.template.parameterType}</td>
                  <td>
                    {formatNumber(current.actualValue)} / {formatNumber(previous?.actualValue ?? null)} / {formatDelta(delta(current.actualValue, previous?.actualValue ?? null))}
                  </td>
                  <td>
                    {formatNumber(current.executedQty)} / {formatNumber(previous?.executedQty ?? null)} / {formatDelta(delta(current.executedQty, previous?.executedQty ?? null))}
                  </td>
                  <td>
                    {formatNumber(current.remainingQty)} / {formatNumber(previous?.remainingQty ?? null)} / {formatDelta(delta(current.remainingQty, previous?.remainingQty ?? null))}
                  </td>
                  <td>
                    {formatNumber(current.crewCount)} / {formatNumber(previous?.crewCount ?? null)} / {formatDelta(delta(current.crewCount, previous?.crewCount ?? null))}
                  </td>
                  <td>
                    {formatNumber(current.stoppageCount)} / {formatNumber(previous?.stoppageCount ?? null)} / {formatDelta(delta(current.stoppageCount, previous?.stoppageCount ?? null))}
                  </td>
                  <td>
                    {formatNumber(current.downtimeHoursTotal)} / {formatNumber(previous?.downtimeHoursTotal ?? null)} / {formatDelta(delta(current.downtimeHoursTotal, previous?.downtimeHoursTotal ?? null))}
                  </td>
                  <td>
                    {missingCurrent ? "Missing current update" : ""}
                    {missingCurrent && missingPrevious ? " | " : ""}
                    {missingPrevious ? "No previous row" : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h3>Procurement Comparison</h3>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Current Forecast</th>
              <th>Previous Forecast</th>
              <th>Slip (days)</th>
              <th>Status (Current / Previous)</th>
              <th>Status Change</th>
              <th>Delivered This Period</th>
            </tr>
          </thead>
          <tbody>
            {criticalItems.map((item) => {
              const current = currentProcByItem.get(item.id);
              const previous = previousProcByItem.get(item.id);

              const slipDays = daysBetween(current?.forecastDeliveryDate ?? null, previous?.forecastDeliveryDate ?? null);
              const statusChanged = current?.status && previous?.status ? current.status !== previous.status : null;
              const deliveredThisPeriod = current?.status === "delivered" && previous?.status !== "delivered";

              return (
                <tr key={item.id}>
                  <td>
                    <strong>{item.itemCode}</strong> - {item.itemName}
                  </td>
                  <td>{current?.forecastDeliveryDate ? new Date(current.forecastDeliveryDate).toLocaleDateString() : "-"}</td>
                  <td>{previous?.forecastDeliveryDate ? new Date(previous.forecastDeliveryDate).toLocaleDateString() : "-"}</td>
                  <td>{slipDays === null ? "-" : slipDays}</td>
                  <td>
                    {current?.status ?? "-"} / {previous?.status ?? "-"}
                  </td>
                  <td>
                    {statusChanged === null ? "-" : statusChanged ? "Changed" : "No change"}
                  </td>
                  <td>{deliveredThisPeriod ? "Yes" : "No"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
