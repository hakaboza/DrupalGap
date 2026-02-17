"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Program = { id: number; name: string; code: string | null };

export default function ProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadPrograms() {
    setLoading(true);
    const response = await fetch("/api/programs");
    const json = await response.json();
    if (!response.ok) {
      setError(json.message ?? "Failed to load programs.");
      setLoading(false);
      return;
    }
    setPrograms(json.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadPrograms();
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    const response = await fetch("/api/programs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, code: code || undefined })
    });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to create program.");
      return;
    }

    setName("");
    setCode("");
    setMessage("Program created.");
    loadPrograms();
  }

  return (
    <section>
      <div className="panel">
        <h2>Programs</h2>
        <form onSubmit={onSubmit}>
          <input placeholder="Program name" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Program code (optional)" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit">Create Program</button>
        </form>
        {error ? <p className="error">{error}</p> : null}
        {message ? <p className="success">{message}</p> : null}
      </div>

      <div className="panel">
        <h3>Existing Programs</h3>
        {loading ? <p>Loading programs...</p> : null}
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Code</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {programs.map((program) => (
              <tr key={program.id}>
                <td>{program.id}</td>
                <td>{program.name}</td>
                <td>{program.code ?? "-"}</td>
                <td>
                  <Link href={`/programs/${program.id}/templates`}>Templates</Link>
                  {" | "}
                  <Link href={`/programs/${program.id}/periods`}>Periods</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
