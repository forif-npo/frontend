import type { AdminTeam } from "@core/types/hackathon";

export function formatTeamDisplayName(
  team?: Pick<AdminTeam, "name" | "management_label"> | null,
  fallback?: string | null,
): string {
  const name = team?.name?.trim();
  const label = team?.management_label?.trim();
  if (!name) return label || fallback?.trim() || "-";
  return label && label !== name ? `${name}(${label})` : name;
}
