"use client";

import { useEffect, useState } from "react";

type ProjectParameter = {
  id: number;
  status: "active" | "disabled";
  template: { name: string; key: string; parameterType: string };
};

export default function ProjectParametersPage({ params }: { params: { id: string } }) {
  const projectId = params.id;
  const [parameters, setParameters] = useState<ProjectParameter[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const response = await fetch(`/api/projects/${projectId}/parameters`);
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to load parameters.");
      setLoading(false);
      return;
    }

    setParameters(json.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [projectId]);

  async function toggle(projectParameterId: number) {
    setError("");
    setMessage("");

    const response = await fetch(`/api/projects/${projectId}/parameters/${projectParameterId}/toggle`, {
      method: "PATCH"
    });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Toggle failed.");
      return;
    }

    setMessage(`Parameter ${json.data.id} updated.`);
    load();
  }

  return (
    <section className="panel">
      <h2>Project {projectId} Parameters</h2>
      {error ? <p className="error">{error}</p> : null}
      {message ? <p className="success">{message}</p> : null}
      {loading ? <p>Loading parameters...</p> : null}
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Template</th>
            <th>Key</th>
            <th>Type</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {parameters.map((param) => (
            <tr key={param.id}>
              <td>{param.id}</td>
              <td>{param.template.name}</td>
              <td>{param.template.key}</td>
              <td>{param.template.parameterType}</td>
              <td>{param.status}</td>
              <td>
                <button type="button" onClick={() => toggle(param.id)}>
                  Toggle Active/Disabled
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
