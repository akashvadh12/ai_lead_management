/** Filters the "Move to project" picker by project or client name. */
export function filterProjectOptions<T extends { name: string; leadName: string }>(projects: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return projects;
  return projects.filter((p) => p.name.toLowerCase().includes(q) || p.leadName.toLowerCase().includes(q));
}
