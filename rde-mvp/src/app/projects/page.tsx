"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Program = { id: number; name: string };
type Project = { id: number; name: string; code: string | null };

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [assignProgramId, setAssignProgramId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    const [projectsRes, programsRes] = await Promise.all([fetch("/api/projects"), fetch("/api/programs")]);
    const projectsJson = await projectsRes.json();
    const programsJson = await programsRes.json();
    if (!projectsRes.ok) {
      setError(projectsJson.message ?? "Failed to load projects.");
      setLoading(false);
      return;
    }
    if (!programsRes.ok) {
      setError(programsJson.message ?? "Failed to load programs.");
      setLoading(false);
      return;
    }
    setProjects(projectsJson.data ?? []);
    setPrograms(programsJson.data ?? []);
    if ((programsJson.data ?? []).length > 0 && !assignProgramId) {
      setAssignProgramId(String(programsJson.data[0].id));
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, code: code || undefined })
    });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to create project.");
      return;
    }

    setName("");
    setCode("");
    setMessage("Project created.");
    loadAll();
  }

  async function assignProject(projectId: number) {
    setError("");
    setMessage("");
    if (!assignProgramId) {
      setError("Select a program first.");
      return;
    }

    const response = await fetch(`/api/programs/${assignProgramId}/projects/${projectId}`, { method: "POST" });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to assign project.");
      return;
    }

    setMessage("Project assigned to program.");
  }

  return (
    <section>
      <div className="panel">
        <h2>Projects</h2>
        <form onSubmit={onCreate}>
          <input placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Project code (optional)" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit">Create Project</button>
        </form>
        {error ? <p className="error">{error}</p> : null}
        {message ? <p className="success">{message}</p> : null}
      </div>

      <div className="panel">
        <h3>Assign to Program</h3>
        <select value={assignProgramId} onChange={(e) => setAssignProgramId(e.target.value)}>
          {programs.map((program) => (
            <option value={program.id} key={program.id}>
              {program.name}
            </option>
          ))}
        </select>
      </div>

      <div className="panel">
        <h3>Existing Projects</h3>
        {loading ? <p>Loading projects...</p> : null}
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
            {projects.map((project) => (
              <tr key={project.id}>
                <td>{project.id}</td>
                <td>{project.name}</td>
                <td>{project.code ?? "-"}</td>
                <td>
                  <button type="button" onClick={() => assignProject(project.id)}>
                    Assign
                  </button>
                  {" "}
                  <Link href={`/projects/${project.id}/parameters`}>Parameters</Link>
                  {" | "}
                  <Link href={`/projects/${project.id}/periods/1/update`}>Period 1 Update</Link>
                  {" | "}
                  <Link href={`/projects/${project.id}/periods/1/summary`}>Period 1 Summary</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
