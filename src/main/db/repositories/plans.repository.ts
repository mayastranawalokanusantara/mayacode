import type { AgentPlan } from '@shared/contracts/chat.contract';
import type { Database } from '../database';

export function savePlan(db: Database, sessionId: string, plan: AgentPlan): void {
  db.prepare(
    `INSERT INTO session_plans (session_id, payload, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(session_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
  ).run(sessionId, JSON.stringify(plan), plan.updatedAt);
}

export function getPlan(db: Database, sessionId: string): AgentPlan | null {
  const row = db.prepare('SELECT payload FROM session_plans WHERE session_id = ?').get(sessionId) as
    | { payload: string }
    | undefined;
  if (!row) {
    return null;
  }
  try {
    const parsed = JSON.parse(row.payload) as AgentPlan;
    if (!Array.isArray(parsed.steps)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPlan(db: Database, sessionId: string): void {
  db.prepare('DELETE FROM session_plans WHERE session_id = ?').run(sessionId);
}
