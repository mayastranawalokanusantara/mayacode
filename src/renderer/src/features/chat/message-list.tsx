import { useEffect, useMemo, useRef } from 'react';
import { ArrowUp, FileText } from 'lucide-react';
import type { ChatMessage, ToolActivity } from '@shared/contracts/chat.contract';
import { useWorkspaceStore } from '../../stores/store';
import { Markdown } from './markdown';
import { ToolRow } from './tool-row';
import { CompactionCard } from './compaction-card';
import { formatBytes, formatTokens, relativeTime } from '../../lib/format';

type Entry =
  | { kind: 'message'; message: ChatMessage }
  | { kind: 'tool'; tool: ToolActivity };

function toolTarget(argumentsText: string): string {
  try {
    const parsed = JSON.parse(argumentsText) as Record<string, unknown>;
    const candidate = parsed['path'] ?? parsed['query'] ?? parsed['name'];
    return typeof candidate === 'string' ? candidate : '';
  } catch {
    return '';
  }
}

function buildEntries(messages: ChatMessage[]): Entry[] {
  const entries: Entry[] = [];
  const indexByCall = new Map<string, number>();
  for (const message of messages) {
    if (message.role === 'tool') {
      if (message.toolCalls && message.toolCalls.length > 0) {
        for (const call of message.toolCalls) {
          indexByCall.set(call.id, entries.length);
          entries.push({
            kind: 'tool',
            tool: {
              id: call.id,
              name: call.name,
              target: toolTarget(call.arguments),
              status: 'completed',
              ...(message.usage ? { usage: message.usage } : {}),
            },
          });
        }
        continue;
      }
      const index = message.toolCallId ? indexByCall.get(message.toolCallId) : undefined;
      const detail = message.text.slice(0, 100_000);
      if (index !== undefined) {
        const entry = entries[index];
        if (entry?.kind === 'tool') {
          entries[index] = {
            kind: 'tool',
            tool: {
              ...entry.tool,
              status: detail.startsWith('Error:') || detail.startsWith('The user denied') ? 'failed' : 'completed',
              ...(detail ? { detail } : {}),
            },
          };
        }
      }
      continue;
    }
    if (message.role === 'system') {
      if (message.compaction) {
        entries.push({ kind: 'message', message });
      }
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
  const entries = useMemo(() => buildEntries(messages), [messages]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: 'end' }));
    return () => cancelAnimationFrame(frame);
  }, [entries.length, streaming.text, streaming.tools.length]);

  if (entries.length === 0 && !streaming.runId) {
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
      {entries.map((entry) =>
        entry.kind === 'tool' ? (
          <ToolRow key={`tool-${entry.tool.id}`} tool={entry.tool} />
        ) : entry.message.compaction ? (
          <CompactionCard key={entry.message.id} compaction={entry.message.compaction} />
        ) : entry.message.role === 'user' ? (
          <div key={entry.message.id} className="flex justify-end">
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
          <div key={entry.message.id} className="group">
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
        ),
      )}

      {streaming.tools.map((tool) => (
        <ToolRow key={`stream-${tool.id}`} tool={tool} />
      ))}

      {streaming.reasoning ? (
        <details className="rounded-md border border-line bg-surface-muted/50 px-2.5 py-1.5 text-[11.5px] text-ink-muted">
          <summary className="cursor-pointer select-none">Reasoning</summary>
          <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">{streaming.reasoning}</p>
        </details>
      ) : null}

      {streaming.runId && streaming.text ? (
        <div>
          <Markdown content={streaming.text} />
          <span className="mt-1 inline-block h-3 w-[6px] animate-pulse bg-ink-muted" />
          {streaming.usage ? (
            <div className="mt-1 text-[10px] tabular-nums text-ink-faint">
              ↑ {formatTokens(streaming.usage.inputTokens)} ↓ {formatTokens(streaming.usage.outputTokens)}
            </div>
          ) : null}
        </div>
      ) : null}

      {streaming.runId && !streaming.text && streaming.tools.length === 0 ? (
        <p className="text-[12px] text-ink-faint">Thinking</p>
      ) : null}


      <div ref={bottomRef} />
    </div>
  );
}
