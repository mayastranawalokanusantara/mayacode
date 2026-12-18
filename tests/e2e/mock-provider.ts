import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

function mockCallId(prefix: string): string {
  return `mock_${prefix}_${randomUUID()}`;
}

type ChatMessage = {
  role?: string;
  content?: unknown;
};

function textOf(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === 'object' && 'text' in part ? String((part as { text?: unknown }).text ?? '') : ''))
      .join(' ');
  }
  return '';
}

function hasImageContent(messages: ChatMessage[]): boolean {
  return messages.some((message) =>
    Array.isArray(message.content) &&
    message.content.some((part) => {
      if (!part || typeof part !== 'object' || !('type' in part)) {
        return false;
      }
      const type = String((part as { type?: unknown }).type);
      return type === 'image_url' || type === 'input_image';
    }),
  );
}

function lastUserText(messages: ChatMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role === 'user') {
      return textOf(message.content);
    }
  }
  return '';
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(payload));
}

function writeEvent(response: ServerResponse, payload: unknown): void {
  response.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function startStream(response: ServerResponse): void {
  response.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
}

function finish(response: ServerResponse): void {
  response.write('data: [DONE]\n\n');
  response.end();
}

function writeToolCall(
  response: ServerResponse,
  promptTokens: number,
  eventId: string,
  callId: string,
  name: string,
  args: Record<string, unknown>,
): void {
  writeEvent(response, {
    id: eventId,
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model: 'mock-chat',
    choices: [
      {
        index: 0,
        delta: {
          tool_calls: [
            {
              index: 0,
              id: callId,
              type: 'function',
              function: { name, arguments: JSON.stringify(args) },
            },
          ],
        },
        finish_reason: null,
      },
    ],
  });
  writeEvent(response, {
    id: eventId,
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model: 'mock-chat',
    choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
    usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
  });
  finish(response);
}

export class MockProvider {
  private server: Server | null = null;
  private readonly requests = new Map<string, number>();
  port = 0;

  requestsFor(text: string): number {
    return this.requests.get(text) ?? 0;
  }

  get baseUrl(): string {
    return `http://127.0.0.1:${this.port}/v1`;
  }

  async start(): Promise<void> {
    this.server = createServer((request, response) => {
      void this.handle(request, response);
    });
    await new Promise<void>((resolve) => {
      this.server?.listen(0, '127.0.0.1', () => resolve());
    });
    const address = this.server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Mock provider failed to bind a port');
    }
    this.port = address.port;
  }

  async stop(): Promise<void> {
    if (!this.server) {
      return;
    }
    await new Promise<void>((resolve) => this.server?.close(() => resolve()));
    this.server = null;
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.method === 'GET' && request.url?.endsWith('/models')) {
      sendJson(response, 200, {
        object: 'list',
        data: [
          { id: 'mock-chat', name: 'Mock Chat', context_window: 128000 },
          { id: 'mock-small', name: 'Mock Small', context_window: 32000 },
        ],
      });
      return;
    }

    if (request.method === 'POST' && request.url?.endsWith('/chat/completions')) {
      const raw = await readBody(request);
      let body: { messages?: ChatMessage[]; stream?: boolean } = {};
      try {
        body = JSON.parse(raw) as { messages?: ChatMessage[]; stream?: boolean };
      } catch {
        sendJson(response, 400, { error: { message: 'Invalid JSON body' } });
        return;
      }
      const messages = body.messages ?? [];
      const hasToolResult = messages.some((message) => message.role === 'tool');
      const userText = lastUserText(messages);
      const requestCount = (this.requests.get(userText) ?? 0) + 1;
      this.requests.set(userText, requestCount);
      const largeContext = /large context/i.test(userText);
      const promptTokens = largeContext ? 120_000 : 12;
      const isCompaction = messages.some(
        (message) => message.role === 'system' && textOf(message.content).includes('Context compactor for Mayacode'),
      );
      const summary =
        '# Objective and current state\n- Continue the active project work.\n\n# Open tasks and next steps\n- Resume the pending task after compaction.';

      if (isCompaction) {
        if (body.stream === false) {
          sendJson(response, 200, {
            id: 'mock-compact',
            object: 'chat.completion',
            created: Math.floor(Date.now() / 1000),
            model: 'mock-chat',
            choices: [{ index: 0, message: { role: 'assistant', content: summary }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 5000, completion_tokens: 300, total_tokens: 5300 },
          });
          return;
        }
        startStream(response);
        writeEvent(response, {
          id: 'mock-compact',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: { role: 'assistant', content: summary }, finish_reason: null }],
        });
        writeEvent(response, {
          id: 'mock-compact',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
          usage: { prompt_tokens: 5000, completion_tokens: 300, total_tokens: 5300 },
        });
        finish(response);
        return;
      }

      if ((/drop the connection/i.test(userText) && requestCount === 1) || /drop forever/i.test(userText)) {
        startStream(response);
        writeEvent(response, {
          id: 'mock-drop',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: { role: 'assistant', content: 'Partial answer kept. ' }, finish_reason: null }],
        });
        writeEvent(response, {
          id: 'mock-drop',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: { content: 'This part must survive the interruption.' }, finish_reason: null }],
        });
        response.socket?.setNoDelay(true);
        setTimeout(() => response.destroy(), 400);
        return;
      }

      const lastUserIndex = messages.reduce(
        (index, message, current) => (message.role === 'user' ? current : index),
        -1,
      );
      const hasToolAfterUser = messages.slice(lastUserIndex + 1).some((message) => message.role === 'tool');
      const toolResultsAfterUser = messages.slice(lastUserIndex + 1).filter((message) => message.role === 'tool').length;
      const isWritePrompt = /write/i.test(userText);
      const isCommandPrompt = /command|terminal/i.test(userText);
      const isPreviewPrompt = /preview/i.test(userText);
      const isSlowCommand = /slow command/i.test(userText);
      const workSteps = isCommandPrompt
        ? ['Inspect the request', 'Run the command', 'Check the output']
        : isPreviewPrompt
          ? ['Inspect the page', 'Capture the preview', 'Report the result']
          : ['Inspect the request', 'Write the change', 'Verify the result'];
      const wantsWorkPlan = (isWritePrompt || isCommandPrompt || isPreviewPrompt) && toolResultsAfterUser === 0;
      const wantsWorkPlanComplete = (isWritePrompt || isCommandPrompt || isPreviewPrompt) && toolResultsAfterUser === 2;
      const lastTool = [...messages].reverse().find((message) => message.role === 'tool');
      const workDenied = lastTool ? /denied/i.test(textOf(lastTool.content)) : false;
      const wantsWrite = isWritePrompt && toolResultsAfterUser === 1;
      const writesNewFile = /new file inside src/i.test(userText);
      const wantsPreview = isPreviewPrompt && toolResultsAfterUser === 1;
      const wantsCommand = isCommandPrompt && toolResultsAfterUser === 1;
      const wantsSkill = /read the mock skill/i.test(userText) && !hasToolAfterUser;
      const wantsPlan = /make a plan/i.test(userText) && !hasToolAfterUser;
      const wantsPlanUpdate = /make a plan/i.test(userText) && toolResultsAfterUser === 1;
      const wantsPlanRead = /make a plan/i.test(userText) && toolResultsAfterUser === 2;
      const wantsPlanPreview = /make a plan/i.test(userText) && toolResultsAfterUser === 3;
      const wantsGuardWrite = /fix without a plan/i.test(userText) && toolResultsAfterUser === 0;
      const wantsGuardPlan = /fix without a plan/i.test(userText) && toolResultsAfterUser === 1;
      const isSearchPrompt = /search the web/i.test(userText);
      const wantsSearch = isSearchPrompt && !hasToolAfterUser;
      const isDownloadSave = /download and save/i.test(userText);
      const isDownloadTemp = /download temporary/i.test(userText);
      const downloadUrl = /https?:\/\/[^\s"'`]+/.exec(userText)?.[0]?.replace(/[.,;)]+$/, '') ?? '';
      const saveDownloadPath = /save it to\s+([A-Za-z0-9_./-]+)/i.exec(userText)?.[1] ?? 'assets/downloaded-image.png';
      const toolOutputs = messages
        .slice(lastUserIndex + 1)
        .filter((message) => message.role === 'tool')
        .map((message) => textOf(message.content))
        .join('\n');
      const downloadId = /Download ID: ([a-f0-9-]+)/.exec(toolOutputs)?.[1] ?? '';
      const wantsDownloadPlan = (isDownloadSave || isDownloadTemp) && toolResultsAfterUser === 0;
      const wantsDownloadUrl = (isDownloadSave || isDownloadTemp) && toolResultsAfterUser === 1;
      const wantsSaveDownload = isDownloadSave && toolResultsAfterUser === 2;
      const wantsReadDownload = isDownloadTemp && toolResultsAfterUser === 2;
      const wantsDeleteDownload = isDownloadTemp && toolResultsAfterUser === 3;
      const wantsDownloadPlanComplete =
        (isDownloadSave && toolResultsAfterUser === 3) || (isDownloadTemp && toolResultsAfterUser === 4);
      const wantsSequence = /show the order/i.test(userText) && !hasToolAfterUser;
      const wantsSlow = /stream slowly/i.test(userText) && !hasToolAfterUser;
      const content = /render markdown/i.test(userText)
        ? '# Tree diagram\n\n```\nproject\n├── src\n│   └── main.ts\n└── README.md\n```\n\n- first item\n- second item'
        : hasToolResult
          ? isDownloadSave && toolResultsAfterUser >= 4
            ? 'Download saved to project.'
            : isDownloadTemp && toolResultsAfterUser >= 5
              ? 'Temporary reference cleaned up.'
              : isSearchPrompt
                ? 'Web search complete.'
                : /read the mock skill/i.test(userText)
            ? 'Skill applied.'
            : /fix without a plan/i.test(userText)
              ? 'Plan created after guard.'
              : /make a plan/i.test(userText)
                ? 'Plan created.'
                : /show the order/i.test(userText)
                ? 'After the tool.'
                : isPreviewPrompt
              ? 'Preview ready.'
              : isCommandPrompt
                ? 'Command finished.'
                : 'Write request handled.'
          : largeContext
            ? 'Context marked.'
            : /continue after compaction/i.test(userText)
              ? 'Compaction complete.'
              : hasImageContent(messages)
                ? 'The image is red.'
                : /drop the connection/i.test(userText)
                  ? 'Connection recovered.'
                  : /drop forever/i.test(userText)
                    ? 'Connection recovered.'
                    : 'Hello from the mock provider.';

      startStream(response);
      writeEvent(response, {
        id: 'mock-1',
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: 'mock-chat',
        choices: [{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: null }],
      });

      if (wantsWorkPlan) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('work_plan'),
                    type: 'function',
                    function: {
                      name: 'update_plan',
                      arguments: JSON.stringify({
                        explanation: 'Plan the work before touching the project.',
                        steps: workSteps.map((title, index) => ({
                          title,
                          status: index === 0 ? 'completed' : index === 1 ? 'in_progress' : 'pending',
                        })),
                      }),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsWorkPlanComplete) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('work_done'),
                    type: 'function',
                    function: {
                      name: 'update_plan',
                      arguments: JSON.stringify({
                        explanation: workDenied
                          ? 'The write was denied, so the remaining steps stay open.'
                          : 'Work finished and verified.',
                        steps: workSteps.map((title, index) => ({
                          title,
                          status: workDenied
                            ? index === 0
                              ? 'completed'
                              : 'pending'
                            : 'completed',
                        })),
                      }),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsGuardWrite) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('guard_write'),
                    type: 'function',
                    function: {
                      name: 'write_file',
                      arguments: JSON.stringify({ path: 'guard.txt', content: 'should not exist' }),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsGuardPlan) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('guard_plan'),
                    type: 'function',
                    function: {
                      name: 'update_plan',
                      arguments: JSON.stringify({
                        explanation: 'The write was blocked until a plan existed.',
                        steps: [
                          { title: 'Create the plan', status: 'completed' },
                          { title: 'Apply the guarded write', status: 'in_progress' },
                        ],
                      }),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsDownloadPlan) {
        writeToolCall(response, promptTokens, 'mock-download-plan', mockCallId('download_plan'), 'update_plan', {
          explanation: 'Download the file to temporary storage first, then use or place it.',
          steps: [
            { title: 'Download to temporary storage', status: 'in_progress' },
            { title: 'Use or place the downloaded file', status: 'pending' },
          ],
        });
        return;
      }

      if (wantsDownloadUrl) {
        writeToolCall(response, promptTokens, 'mock-download-url', mockCallId('download_url'), 'download_url', {
          url: downloadUrl,
        });
        return;
      }

      if (wantsSaveDownload) {
        writeToolCall(response, promptTokens, 'mock-save-download', mockCallId('save_download'), 'save_download', {
          id: downloadId,
          path: saveDownloadPath,
        });
        return;
      }

      if (wantsReadDownload) {
        writeToolCall(response, promptTokens, 'mock-read-download', mockCallId('read_download'), 'read_download', {
          id: downloadId,
        });
        return;
      }

      if (wantsDeleteDownload) {
        writeToolCall(response, promptTokens, 'mock-delete-download', mockCallId('delete_download'), 'delete_download', {
          id: downloadId,
        });
        return;
      }

      if (wantsDownloadPlanComplete) {
        writeToolCall(response, promptTokens, 'mock-download-done', mockCallId('download_done'), 'update_plan', {
          explanation: 'Download workflow finished and verified.',
          steps: [
            { title: 'Download to temporary storage', status: 'completed' },
            { title: 'Use or place the downloaded file', status: 'completed' },
          ],
        });
        return;
      }

      if (wantsSearch) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('search_web'),
                    type: 'function',
                    function: {
                      name: 'search_web',
                      arguments: JSON.stringify({
                        query: 'TinyFish search API',
                        purpose: 'Find current TinyFish search API documentation',
                        domainType: 'web',
                        includeDomains: 'docs.tinyfish.ai,github.com',
                      }),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsSlow) {
        let count = 0;
        const timer = setInterval(() => {
          if (response.destroyed || response.writableEnded) {
            clearInterval(timer);
            return;
          }
          count += 1;
          writeEvent(response, {
            id: 'mock-slow',
            object: 'chat.completion.chunk',
            created: Math.floor(Date.now() / 1000),
            model: 'mock-chat',
            choices: [
              {
                index: 0,
                delta: { content: count === 1 ? 'Slow answer started. ' : `Chunk ${count}. ` },
                finish_reason: null,
              },
            ],
          });
          if (count >= 20) {
            clearInterval(timer);
            writeEvent(response, {
              id: 'mock-slow',
              object: 'chat.completion.chunk',
              created: Math.floor(Date.now() / 1000),
              model: 'mock-chat',
              choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
              usage: { prompt_tokens: promptTokens, completion_tokens: 40, total_tokens: promptTokens + 40 },
            });
            finish(response);
          }
        }, 250);
        response.on('close', () => clearInterval(timer));
        return;
      }

      if (wantsSequence) {
        writeEvent(response, {
          id: 'mock-seq',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: { content: 'Before the tool.' }, finish_reason: null }],
        });
        writeEvent(response, {
          id: 'mock-seq',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('sequence'),
                    type: 'function',
                    function: { name: 'read_file', arguments: '{"path":"README.md"}' },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-seq',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 8, total_tokens: promptTokens + 8 },
        });
        finish(response);
        return;
      }

      if (wantsPreview) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('preview'),
                    type: 'function',
                    function: { name: 'preview_page', arguments: '{"path":"preview.html","width":1024,"height":720}' },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsCommand) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('command'),
                    type: 'function',
                    function: {
                      name: 'run_command',
                      arguments: isSlowCommand
                        ? '{"command":"sleep 5","timeoutSeconds":30}'
                        : '{"command":"printf terminal-ok","cwd":".","timeoutSeconds":30}',
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsPlan) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('plan'),
                    type: 'function',
                    function: {
                      name: 'update_plan',
                      arguments: JSON.stringify({
                        explanation: 'A small plan for this task.',
                        steps: [
                          { title: 'Inspect files', status: 'completed' },
                          { title: 'Patch code', status: 'in_progress' },
                          { title: 'Verify', status: 'pending' },
                        ],
                      }),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsPlanUpdate) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('plan_2'),
                    type: 'function',
                    function: {
                      name: 'update_plan',
                      arguments: JSON.stringify({
                        explanation: 'First steps verified.',
                        steps: [
                          { title: 'Inspect files', status: 'completed' },
                          { title: 'Patch code', status: 'completed' },
                          { title: 'Verify', status: 'in_progress' },
                        ],
                      }),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsPlanRead) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: { content: 'Inspecting the README and test scripts now.' },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('plan_read'),
                    type: 'function',
                    function: { name: 'read_file', arguments: '{"path":"README.md"}' },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsPlanPreview) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('plan_preview'),
                    type: 'function',
                    function: {
                      name: 'preview_page',
                      arguments: '{"path":"preview.html","width":1024,"height":720}',
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsSkill) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('skill'),
                    type: 'function',
                    function: { name: 'load_skill', arguments: '{"name":"mock-skill"}' },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      if (wantsWrite) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: mockCallId('write'),
                    type: 'function',
                    function: {
                      name: 'write_file',
                      arguments: JSON.stringify(
                        writesNewFile
                          ? { path: 'src/agent-created.txt', content: 'created by mock agent' }
                          : { path: 'note.txt', content: 'hello from mock' },
                      ),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        });
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
        });
        finish(response);
        return;
      }

      for (const piece of content.split(' ')) {
        writeEvent(response, {
          id: 'mock-1',
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: 'mock-chat',
          choices: [{ index: 0, delta: { content: `${piece} ` }, finish_reason: null }],
        });
      }
      writeEvent(response, {
        id: 'mock-1',
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: 'mock-chat',
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        usage: { prompt_tokens: promptTokens, completion_tokens: 6, total_tokens: promptTokens + 6 },
      });
      finish(response);
      return;
    }

    sendJson(response, 404, { error: { message: 'Not found' } });
  }
}
