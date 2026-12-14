export function planRequired(hasPlan: boolean, tool: string): string | null {
  if (hasPlan) {
    return null;
  }
  return `Error: create a plan with update_plan before using ${tool}. This is a work request and the plan must exist before any work tool runs.`;
}
