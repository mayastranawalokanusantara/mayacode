import { useEffect, useMemo, useRef } from 'react';
import { ArrowUp, FileText } from 'lucide-react';
import type { AgentPlan, ChatMessage, ToolActivity } from '@shared/contracts/chat.contract';
import { useWorkspaceStore } from '../../stores/store';
import type { StreamingPart } from '../../stores/types';
import { Markdown } from './markdown';
import { ToolRow } from './tool-row';
import { CompactionCard } from './compaction-card';
import { PlanBlock } from './plan-block';
import { ReconnectNotice } from './reconnect-notice';
import { formatBytes, formatTokens, relativeTime } from '../../lib/format';
import type { PlanActivityItem } from './plan-activity';

type PlanEntry = {
  kind: 'plan';
  message: ChatMessage;
  plan: AgentPlan;
  activity: PlanActivityItem[];
  finalAssistantId: string | null;
};

type Entry =
  | { kind: 'message'; message: ChatMessage }
  | { kind: 'tool'; tool: ToolActivity }
  | PlanEntry;

type EntryGroup =
  | { kind: 'single'; entry: Entry }
  | { kind: 'tools'; tools: ToolActivity[] };

function groupEntries(entries: Entry[]): EntryGroup[] {
  const groups: EntryGroup[] = [];
  for (const entry of entries) {
    if (entry.kind === 'tool') {
      const last = groups[groups.length - 1];
      if (last?.kind === 'tools') {
        last.tools.push(entry.tool);
      } else {
        groups.push({ kind: 'tools', tools: [entry.tool] });
      }
      continue;
    }
    groups.push({ kind: 'single', entry });
  }
  return groups;
}

function InterruptedMarker({ at }: { at: string }): React.JSX.Element {
  const time = new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return (
    <div data-chat-entry="interrupted" className="my-1 flex items-center gap-3 text-[10px] text-ink-faint">
      <span className="h-px flex-1 bg-line" />
      <span>Interrupted at {time}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

type StreamingGroup =
  | { kind: 'text'; part: Extract<StreamingPart, { kind: 'text' }> }
  | { kind: 'tools'; tools: ToolActivity[] };

function groupStreamingParts(parts: StreamingPart[]): StreamingGroup[] {
  const groups: StreamingGroup[] = [];
  for (const part of parts) {
    if (part.kind === 'tool') {
      const last = groups[groups.length - 1];
      if (last?.kind === 'tools') {
        last.tools.push(part.tool);
      } else {
        groups.push({ kind: 'tools', tools: [part.tool] });
      }
      continue;
    }
    if (part.text.length > 0) {
      groups.push({ kind: 'text', part });
    }
  }
  return groups;
}

function StreamingTimeline({ parts, running }: { parts: StreamingPart[]; running: boolean }): React.JSX.Element {
  const groups = groupStreamingParts(parts);
  const last = groups[groups.length - 1];
  return (
    <>
      {groups.map((group) =>
        group.kind === 'tools' ? (
          <ToolGroup key={`stream-tools-${group.tools[0]?.id ?? 'group'}`} tools={group.tools} />
        ) : (
          <div key={group.part.id}>
            <Markdown content={group.part.text} />
            {running && last === group ? (
              <span className="mt-1 inline-block h-3 w-[6px] animate-caret bg-ink-muted" />
            ) : null}
          </div>
        ),
      )}
    </>
  );
}

function ToolGroup({ tools }: { tools: ToolActivity[] }): React.JSX.Element {
  return (
    <div data-chat-entry="tools" className="my-2 overflow-hidden rounded-lg border border-line bg-surface-muted/30">
      {tools.map((tool, index) => (
        <div key={tool.id} className={index > 0 ? 'border-t border-line' : undefined}>
          <ToolRow tool={tool} grouped />
        </div>
      ))}
    </div>
  );
}

function toolTarget(argumentsText: string): string {
  try {
    const parsed = JSON.parse(argumentsText) as Record<string, unknown>;
    const candidate = parsed['path'] ?? parsed['url'] ?? parsed['query'] ?? parsed['command'] ?? parsed['name'] ?? parsed['id'];
    return typeof candidate === 'string' ? candidate : '';
  } catch {
    return '';
  }
}

function finalAssistantByIndex(messages: ChatMessage[]): Map<number, string | null> {
  const result = new Map<number, string | null>();
  let start = -1;
  const close = (end: number): void => {
    if (start < 0) {
      return;
    }
    let lastTool = -1;
    let lastAssistant = -1;
    for (let index = start + 1; index < end; index += 1) {
      const message = messages[index];
      if (!message) {
        continue;
      }
      if (message.role === 'tool') {
        lastTool = index;
      }
      if (message.role === 'assistant' && message.text.trim().length > 0) {
        lastAssistant = index;
      }
    }
    const finalId = lastAssistant > lastTool ? messages[lastAssistant]?.id ?? null : null;
    for (let index = start; index < end; index += 1) {
      result.set(index, finalId);
    }
    start = -1;
  };
  messages.forEach((message, index) => {
    if (message.role === 'user') {
      close(index);
      return;
    }
    if (message.role === 'system' && message.plan) {
      close(index);
      start = index;
    }
  });
  close(messages.length);
  return result;
}

function buildEntries(messages: ChatMessage[]): Entry[] {
  const entries: Entry[] = [];
  const finalByIndex = finalAssistantByIndex(messages);
  const planTools = new Map<string, ToolActivity>();
  const unplannedIndexByCall = new Map<string, number>();
  let activePlan: PlanEntry | null = null;
  for (let index = 0; index < messages.length; index += 1) {
    const message = messages[index];
    if (!message) {
      continue;
    }
    if (message.role === 'user') {
      activePlan = null;
      entries.push({ kind: 'message', message });
      continue;
    }
    if (message.role === 'system' && message.plan) {
      const activity: PlanActivityItem[] = [];
      const planEntry: PlanEntry = {
        kind: 'plan',
        message,
        plan: message.plan,
        activity,
        finalAssistantId: finalByIndex.get(index) ?? null,
      };
      activePlan = planEntry;
      entries.push(planEntry);
      continue;
    }
    if (message.role === 'tool') {
      if (message.toolCalls && message.toolCalls.length > 0) {
        for (const call of message.toolCalls) {
          if (call.name === 'update_plan') {
            continue;
          }
          const tool: ToolActivity = {
            id: call.id,
            name: call.name,
            target: toolTarget(call.arguments),
            status: 'completed',
            ...(message.usage ? { usage: message.usage } : {}),
          };
          if (activePlan) {
            activePlan.activity.push({ kind: 'tool', tool });
            planTools.set(call.id, tool);
          } else {
            unplannedIndexByCall.set(call.id, entries.length);
            entries.push({ kind: 'tool', tool });
          }
        }
        continue;
      }
      const detail = message.text.slice(0, 100_000);
      const plannedTool = message.toolCallId ? planTools.get(message.toolCallId) : undefined;
      if (plannedTool) {
        plannedTool.status =
          detail.startsWith('Error:') || detail.startsWith('The user denied') ? 'failed' : 'completed';
        if (detail) {
          plannedTool.detail = detail;
        }
        continue;
      }
      const unplannedIndex = message.toolCallId ? unplannedIndexByCall.get(message.toolCallId) : undefined;
      if (unplannedIndex !== undefined) {
        const entry = entries[unplannedIndex];
        if (entry?.kind === 'tool') {
          entry.tool.status =
            detail.startsWith('Error:') || detail.startsWith('The user denied') ? 'failed' : 'completed';
          if (detail) {
            entry.tool.detail = detail;
          }
        }
      }
      continue;
    }
    if (message.role === 'system') {
      if (message.planActivity && message.planActivity.length > 0) {
        for (const tool of message.planActivity) {
          if (activePlan) {
            activePlan.activity.push({ kind: 'tool', tool });
          } else {
            entries.push({ kind: 'tool', tool });
          }
        }
      }
      if (message.compaction || message.interruptedAt) {
        entries.push({ kind: 'message', message });
      }
      continue;
    }
    if (activePlan && message.id !== activePlan.finalAssistantId && message.text.trim().length > 0) {
      activePlan.activity.push({ kind: 'text', id: message.id, text: message.text, at: message.createdAt });
      continue;
    }
    entries.push({ kind: 'message', message });
  }
  return entries;
}

export function MessageList({ onSuggestion }: { onSuggestion: (text: string) => void }): React.JSX.Element {
  const messages = useWorkspaceStore((state) => state.messages);
  const streaming = useWorkspaceStore((state) => state.streaming);
  const project = useWorkspaceStore((state) => state.project);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const rawEntries = useMemo(() => buildEntries(messages), [messages]);
  const groups = useMemo(() => groupEntries(rawEntries), [rawEntries]);
  const streamedChars = useMemo(
    () =>
      streaming.parts.reduce(
        (total, part) => total + (part.kind === 'text' ? part.text.length : 1),
        0,
      ),
    [streaming.parts],
  );
  const reconnecting = Boolean(streaming.reconnect);
  const currentPlan = useMemo(() => {
    const plan = [...rawEntries]
      .reverse()
      .find((entry) => entry.kind === 'plan' && entry.message.planRunId === streaming.runId);
    return plan?.kind === 'plan' ? plan : null;
  }, [rawEntries, streaming.runId]);
  const liveActivity = useMemo<PlanActivityItem[]>(() => {
    if (!currentPlan) {
      return [];
    }
    const storedTools = new Set<string>();
    for (const item of currentPlan.activity) {
      if (item.kind === 'tool') {
        storedTools.add(item.tool.id);
      }
    }
    const items: PlanActivityItem[] = [];
    for (const part of streaming.parts) {
      if (part.kind === 'text') {
        if (part.text.length > 0) {
          items.push({ kind: 'text', id: part.id, text: part.text, at: part.at });
        }
      } else if (!storedTools.has(part.tool.id)) {
        items.push({ kind: 'tool', tool: part.tool });
      }
    }
    return items;
  }, [currentPlan, streaming.parts]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: 'end' }));
    return () => cancelAnimationFrame(frame);
  }, [rawEntries.length, streamedChars, reconnecting]);

  if (rawEntries.length === 0 && !streaming.runId) {
    return (
      <div className="flex h-full items-center justify-center px-6">
        <div className="w-full max-w-[560px] text-center">
          <div className="mx-auto mb-4 grid h-10 w-10 place-items-center rounded-full border border-line text-ink-faint">
            <ArrowUp size={16} />
          </div>
          <h2 className="text-[17px] font-semibold tracking-[-0.02em]">Ask about this project</h2>
          <p className="mt-1.5 text-[12.5px] text-ink-muted">
            {project ? `${project.name} is ready for questions.` : 'Open a project to begin.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {['Summarize the repository', 'Find the entry point', 'Explain the structure'].map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => onSuggestion(label)}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 py-5">
      {groups.map((group) => {
        if (group.kind === 'tools') {
          return <ToolGroup key={`tools-${group.tools[0]?.id ?? 'group'}`} tools={group.tools} />;
        }
        const entry = group.entry;
        if (entry.kind === 'plan') {
          const current = Boolean(streaming.runId) && entry.message.planRunId === streaming.runId;
          return (
            <PlanBlock
              key={`plan-${entry.message.id}`}
              plan={entry.plan}
              running={current}
              activity={current ? [...entry.activity, ...liveActivity] : entry.activity}
            />
          );
        }
        return entry.kind === 'tool' ? (
          <ToolRow key={`tool-${entry.tool.id}`} tool={entry.tool} />
        ) : entry.message.interruptedAt ? (
          <InterruptedMarker key={entry.message.id} at={entry.message.interruptedAt} />
        ) : entry.message.compaction ? (
          <CompactionCard key={entry.message.id} compaction={entry.message.compaction} />
        ) : entry.message.role === 'user' ? (
          <div key={entry.message.id} data-chat-entry="user" className="flex justify-end">
            <div className="max-w-[85%] rounded-[10px] bg-surface-muted px-3 py-2 text-[13px] leading-relaxed">
              {(() => {
                const attachments = entry.message.attachments ?? [];
                const images = attachments.filter((attachment) => attachment.kind === 'image' && attachment.dataUrl);
                const files = attachments.filter((attachment) => attachment.kind !== 'image' || !attachment.dataUrl);
                const legacyImages = entry.message.images ?? [];
                if (images.length === 0 && files.length === 0 && legacyImages.length === 0) {
                  return null;
                }
                return (
                  <div className="mb-2 space-y-1.5">
                    {images.length > 0 || legacyImages.length > 0 ? (
                      <div
                        className={`grid gap-1.5 ${
                          images.length + legacyImages.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        {images.map((image) => (
                          <img
                            key={image.id}
                            src={image.dataUrl}
                            alt={image.name}
                            className="max-h-[220px] w-full rounded-md border border-line object-cover"
                          />
                        ))}
                        {legacyImages.map((image) => (
                          <img
                            key={image.id}
                            src={image.dataUrl}
                            alt={image.name}
                            className="max-h-[220px] w-full rounded-md border border-line object-cover"
                          />
                        ))}
                      </div>
                    ) : null}
                    {files.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center gap-2 rounded-md border border-line bg-surface px-2 py-1.5"
                      >
                        <FileText size={12} className="shrink-0 text-ink-faint" />
                        <span className="min-w-0 truncate text-[10.5px]">{file.name}</span>
                        <span className="ml-auto shrink-0 text-[9.5px] text-ink-faint">{formatBytes(file.size)}</span>
                      </div>
                    ))}
                  </div>
                );
              })()}
              {entry.message.text}
            </div>
          </div>
        ) : (
          <div key={entry.message.id} data-chat-entry="assistant" className="group">
            <Markdown content={entry.message.text} />
            <div className="mt-1 flex h-3 items-center gap-2 text-[10px] text-ink-faint">
              {entry.message.interrupted ? <span className="font-medium text-danger">Interrupted</span> : null}
              {entry.message.usage ? (
                <span className="tabular-nums">
                  ↑ {formatTokens(entry.message.usage.inputTokens)} ↓ {formatTokens(entry.message.usage.outputTokens)}
                </span>
              ) : null}
              <span className="opacity-0 transition-opacity group-hover:opacity-100">
                {relativeTime(entry.message.createdAt)}
              </span>
            </div>
          </div>
        );
      })}

      {!currentPlan && streaming.parts.length > 0 ? (
        <StreamingTimeline parts={streaming.parts} running={Boolean(streaming.runId)} />
      ) : null}

      {streaming.reconnect ? <ReconnectNotice reconnect={streaming.reconnect} /> : null}

      {streaming.reasoning ? (
        <details className="rounded-md border border-line bg-surface-muted/50 px-2.5 py-1.5 text-[11.5px] text-ink-muted">
          <summary className="cursor-pointer select-none">Reasoning</summary>
          <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">{streaming.reasoning}</p>
        </details>
      ) : null}

      {streaming.parts.length > 0 && streaming.usage ? (
        <div className="text-[10px] tabular-nums text-ink-faint">
          ↑ {formatTokens(streaming.usage.inputTokens)} ↓ {formatTokens(streaming.usage.outputTokens)}
        </div>
      ) : null}

      {streaming.runId && streaming.parts.length === 0 && !streaming.reconnect && !currentPlan ? (
        <p className="text-[12px] text-ink-faint">Thinking</p>
      ) : null}


      <div ref={bottomRef} />
    </div>
  );
}
