import type { AttachmentKind } from '../lib/file-kind';

export type MessageRole = 'user' | 'assistant' | 'tool' | 'system';

export type PlanStepStatus = 'pending' | 'in_progress' | 'completed';

export type PlanStep = {
  id: string;
  title: string;
  status: PlanStepStatus;
};

export type AgentPlan = {
  steps: PlanStep[];
  explanation?: string;
  updatedAt: string;
};

export type ImageAttachment = {
  id: string;
  dataUrl: string;
  mimeType: string;
  name: string;
};

export type FileAttachment = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  dataUrl?: string;
};

export type ToolCallSummary = {
  id: string;
  name: string;
  arguments: string;
};

export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
};

export type CompactionInfo = {
  summary: string;
  createdAt: string;
  reason: 'auto' | 'manual';
  beforeMessages: number;
  estimatedTokens: number;
};

export type ChatMessage = {
  id: string;
  sessionId: string;
  sequence: number;
  role: MessageRole;
  text: string;
  createdAt: string;
  toolCalls?: ToolCallSummary[];
  toolCallId?: string;
  usage?: TokenUsage;
  images?: ImageAttachment[];
  attachments?: FileAttachment[];
  compaction?: CompactionInfo;
  plan?: AgentPlan;
  planRunId?: string;
  planActivity?: ToolActivity[];
  interrupted?: boolean;
  interruptedAt?: string;
};

export type Session = {
  id: string;
  projectId: string;
  title: string;
  providerId: string | null;
  model: string | null;
  contextTokens: number;
  contextWindow: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ToolActivity = {
  id: string;
  name: string;
  target: string;
  status: 'running' | 'completed' | 'failed';
  detail?: string;
  usage?: TokenUsage;
  previewDataUrl?: string;
};

export type ApprovalKind = 'file_write' | 'file_copy' | 'command';

export type ApprovalRequest = {
  approvalId: string;
  runId: string;
  kind: ApprovalKind;
  path?: string;
  bytes?: number;
  sourceName?: string;
  preview?: string;
  diff?: string;
  command?: string;
  cwd?: string;
  timeoutSeconds?: number;
};

export type ChatStreamEvent =
  | { runId: string; sessionId: string; type: 'run_started' }
  | {
      runId: string;
      sessionId: string;
      type: 'connection_retrying';
      attempt: number;
      delayMs: number;
      nextRetryAt: string;
    }
  | { runId: string; sessionId: string; type: 'connection_restored' }
  | { runId: string; sessionId: string; type: 'plan_updated'; plan: AgentPlan; message: ChatMessage }
  | { runId: string; sessionId: string; type: 'text_delta'; delta: string }
  | { runId: string; sessionId: string; type: 'reasoning_delta'; delta: string }
  | { runId: string; sessionId: string; type: 'tool_started'; tool: ToolActivity }
  | { runId: string; sessionId: string; type: 'tool_finished'; tool: ToolActivity }
  | { runId: string; sessionId: string; type: 'message_committed'; message: ChatMessage }
  | { runId: string; sessionId: string; type: 'turn_usage'; turn: number; usage: TokenUsage }
  | { runId: string; sessionId: string; type: 'terminal_output'; toolId: string; stream: 'stdout' | 'stderr'; chunk: string }
  | { runId: string; sessionId: string; type: 'preview_image'; toolId: string; dataUrl: string }
  | { runId: string | null; sessionId: string; type: 'compaction_started'; reason: 'auto' | 'manual' }
  | {
      runId: string | null;
      sessionId: string;
      type: 'compaction_finished';
      summary: string;
      estimatedTokens: number;
      usage?: TokenUsage;
    }
  | { runId: string | null; sessionId: string; type: 'compaction_failed'; error: { code: string; message: string } }
  | { runId: string; sessionId: string; type: 'run_finished'; usage?: TokenUsage }
  | { runId: string; sessionId: string; type: 'run_failed'; error: { code: string; message: string; detail?: string } }
  | { runId: string; sessionId: string; type: 'run_cancelled' };

export type SendMessageInput = {
  sessionId: string;
  text: string;
  activeFilePath?: string | null;
  images?: ImageAttachment[];
  attachments?: FileAttachment[];
};

export type RunHandle = {
  runId: string;
};
