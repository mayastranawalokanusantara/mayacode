import type { ToolActivity } from '@shared/contracts/chat.contract';

export type PlanActivityItem =
  | { kind: 'tool'; tool: ToolActivity }
  | { kind: 'text'; id: string; text: string; at: string };
