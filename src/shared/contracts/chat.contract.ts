export type MessageRole = 'user' | 'assistant' | 'tool' | 'system';

export type ImageAttachment = {
  id: string;
  dataUrl: string;
  mimeType: string;
  name: string;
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
};

export type Session = {
  id: string;
  projectId: string;
  title: string;
  providerId: string | null;
  model: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ToolActivity = {
  id: string;
  name: string;
  target: string;
  status: 'running' | 'completed' | 'failed';
  detail?: string;
};

export type ApprovalRequest = {
  approvalId: string;
  runId: string;
  path: string;
  bytes: number;
  preview: string;
};

export type ChatStreamEvent =
  | { runId: string; sessionId: string; type: 'run_started' }
  | { runId: string; sessionId: string; type: 'text_delta'; delta: string }
  | { runId: string; sessionId: string; type: 'reasoning_delta'; delta: string }
  | { runId: string; sessionId: string; type: 'tool_started'; tool: ToolActivity }
  | { runId: string; sessionId: string; type: 'tool_finished'; tool: ToolActivity }
  | { runId: string; sessionId: string; type: 'message_committed'; message: ChatMessage }
  | { runId: string; sessionId: string; type: 'run_finished'; usage?: TokenUsage }
  | { runId: string; sessionId: string; type: 'run_failed'; error: { code: string; message: string; detail?: string } }
  | { runId: string; sessionId: string; type: 'run_cancelled' };

export type SendMessageInput = {
  sessionId: string;
  text: string;
  activeFilePath?: string | null;
  images?: ImageAttachment[];
};

export type RunHandle = {
  runId: string;
};
