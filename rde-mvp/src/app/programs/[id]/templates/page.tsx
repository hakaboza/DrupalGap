"use client";

import { FormEvent, useEffect, useState } from "react";

type Template = {
  id: number;
  name: string;
  key: string;
  parameterType: "performance" | "stoppage";
  status: "active" | "retired";
};

export default function TemplatesPage({ params }: { params: { id: string } }) {
  const programId = params.id;
  const [templates, setTemplates] = useState<Template[]>([]);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [parameterType, setParameterType] = useState<"performance" | "stoppage">("performance");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadTemplates() {
    setLoading(true);
    const response = await fetch(`/api/programs/${programId}/templates`);
    const json = await response.json();
    if (!response.ok) {
      setError(json.message ?? "Failed to load templates.");
      setLoading(false);
      return;
    }
    setTemplates(json.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadTemplates();
  }, [programId]);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    const response = await fetch(`/api/programs/${programId}/templates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, key, parameterType })
    });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to add template.");
      return;
    }

    setName("");
    setKey("");
    setMessage("Template added.");
    loadTemplates();
  }

  async function retireTemplate(templateId: number) {
    setError("");
    setMessage("");
    const response = await fetch(`/api/templates/${templateId}/retire`, { method: "PATCH" });
    const json = await response.json();

    if (!response.ok) {
      setError(json.message ?? "Failed to retire template.");
      return;
    }

    setMessage("Template retired.");
    loadTemplates();
  }

  return (
    <section>
      <div className="panel">
        <h2>Program {programId} Templates</h2>
        <form onSubmit={onCreate}>
          <input placeholder="Template name" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Template key" value={key} onChange={(e) => setKey(e.target.value)} />
          <select value={parameterType} onChange={(e) => setParameterType(e.target.value as "performance" | "stoppage")}>
            <option value="performance">performance</option>
            <option value="stoppage">stoppage</option>
          </select>
          <button type="submit">Add Template</button>
        </form>
        {error ? <p className="error">{error}</p> : null}
        {message ? <p className="success">{message}</p> : null}
      </div>

      <div className="panel">
        {loading ? <p>Loading templates...</p> : null}
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Key</th>
              <th>Type</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {templates.map((template) => (
              <tr key={template.id}>
                <td>{template.id}</td>
                <td>{template.name}</td>
                <td>{template.key}</td>
                <td>{template.parameterType}</td>
                <td>{template.status}</td>
                <td>
                  {template.status === "active" ? (
                    <button type="button" onClick={() => retireTemplate(template.id)}>
                      Retire
                    </button>
                  ) : (
                    "-"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
