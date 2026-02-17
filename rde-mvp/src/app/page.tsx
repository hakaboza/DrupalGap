import Link from "next/link";

export default function HomePage() {
  return (
    <section>
      <h2>RDE MVP Dashboard</h2>
      <p>Use the navigation to manage programs, projects, templates, parameters, and periods.</p>
      <ul>
        <li>
          <Link href="/programs">Go to Programs</Link>
        </li>
        <li>
          <Link href="/projects">Go to Projects</Link>
        </li>
      </ul>
    </section>
  );
}
