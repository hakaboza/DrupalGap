"use client";

import { FormEvent, useEffect, useState } from "react";

type Period = {
  id: number;
  name: string;
  periodType: "weekly" | "monthly";
  startDate: string;
  endDate: string;
};

export default function ProgramPeriodsPage({ params }: { params: { id: string } }) {
  const programId = params.id;
  const [periods, setPeriods] = useState<Period[]>([]);
  const [name, setName] = useState("");
  const [periodType, setPeriodType] = useState<"weekly" | "monthly">("weekly");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const response = await fetch(`/api/programs/${programId}/periods`);
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to load periods.");
      setLoading(false);
      return;
    }

    setPeriods(json.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [programId]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    const response = await fetch(`/api/programs/${programId}/periods`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        periodType,
        startDate,
        endDate
      })
    });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to create period.");
      return;
    }

    setName("");
    setStartDate("");
    setEndDate("");
    setMessage("Period created.");
    load();
  }

  return (
    <section>
      <div className="panel">
        <h2>Program {programId} Periods</h2>
        <form onSubmit={onSubmit}>
          <input placeholder="Period name" value={name} onChange={(e) => setName(e.target.value)} />
          <select value={periodType} onChange={(e) => setPeriodType(e.target.value as "weekly" | "monthly")}>
            <option value="weekly">weekly</option>
            <option value="monthly">monthly</option>
          </select>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <button type="submit">Create Period</button>
        </form>
        {error ? <p className="error">{error}</p> : null}
        {message ? <p className="success">{message}</p> : null}
      </div>

      <div className="panel">
        {loading ? <p>Loading periods...</p> : null}
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Type</th>
              <th>Start</th>
              <th>End</th>
            </tr>
          </thead>
          <tbody>
            {periods.map((period) => (
              <tr key={period.id}>
                <td>{period.id}</td>
                <td>{period.name}</td>
                <td>{period.periodType}</td>
                <td>{new Date(period.startDate).toLocaleDateString()}</td>
                <td>{new Date(period.endDate).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
