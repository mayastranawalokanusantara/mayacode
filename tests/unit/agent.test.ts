import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AgentInputItem } from '@openai/agents';
import { migrate } from '@main/db/database';
import { upsertProject } from '@main/db/repositories/projects.repository';
import { createSession } from '@main/db/repositories/sessions.repository';
import { appendMessage, listMessages } from '@main/db/repositories/messages.repository';
import { SqliteAgentSession, describeItem } from '@main/agent/sqlite-session';
import { loadAgenticway, readSkill, toAgenticwayStatus } from '@main/agent/agenticway-loader';
import { buildInstructions } from '@main/agent/instructions';

function createDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  return db;
}

function userItem(text: string): AgentInputItem {
  return { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } as AgentInputItem;
}

describe('sqlite agent session', () => {
  it('derives display rows for messages, tool calls, and results', () => {
    expect(describeItem(userItem('hello'))).toEqual({ role: 'user', text: 'hello' });
    expect(
      describeItem({
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: 'hi there' }],
      } as AgentInputItem),
    ).toEqual({ role: 'assistant', text: 'hi there' });
    expect(
      describeItem({
        type: 'function_call',
        callId: 'call-1',
        name: 'read_file',
        arguments: '{"path":"src/index.ts"}',
      } as unknown as AgentInputItem),
    ).toEqual({
      role: 'tool',
      text: '',
      toolCalls: [{ id: 'call-1', name: 'read_file', arguments: '{"path":"src/index.ts"}' }],
    });
    expect(
      describeItem({
        type: 'function_call_result',
        callId: 'call-1',
        output: { type: 'text', text: 'result body' },
      } as unknown as AgentInputItem),
    ).toEqual({ role: 'tool', text: 'result body', toolCallId: 'call-1' });
  });

  it('round trips items and pops the latest one', async () => {
    const db = createDatabase();
    const project = upsertProject(db, 'demo', '/tmp/demo');
    const session = createSession(db, { projectId: project.id, providerId: null, model: null });
    const store = new SqliteAgentSession(db, session.id);

    const items = [userItem('one'), userItem('two')];
    await store.addItems(items);
    const stored = await store.getItems();
    expect(stored).toHaveLength(2);
    expect(await store.getSessionId()).toBe(session.id);

    const popped = await store.popItem();
    expect(popped).toEqual(items[1]);
    expect(listMessages(db, session.id)).toHaveLength(1);

    await store.clearSession();
    expect(await store.getItems()).toHaveLength(0);
    db.close();
  });

  it('shows a skill read indicator without exposing the skill body', async () => {
    const db = createDatabase();
    const project = upsertProject(db, 'demo', '/tmp/demo');
    const session = createSession(db, { projectId: project.id, providerId: null, model: null });
    const store = new SqliteAgentSession(db, session.id);

    await store.addItems([
      {
        type: 'function_call',
        callId: 'call-skill',
        name: 'load_skill',
        arguments: '{"name":"mock-skill"}',
      } as unknown as AgentInputItem,
      {
        type: 'function_call_result',
        callId: 'call-skill',
        output: { type: 'text', text: 'SECRET SKILL BODY' },
      } as unknown as AgentInputItem,
    ]);

    const messages = listMessages(db, session.id);
    const result = messages.find((message) => message.toolCallId === 'call-skill');
    expect(result?.text).toBe('reading skill mock-skill');
    expect(messages.map((message) => message.text).join('\n')).not.toContain('SECRET SKILL BODY');

    const replay = await store.getItems();
    expect(JSON.stringify(replay)).toContain('SECRET SKILL BODY');
    db.close();
  });

  it('keeps skill load errors visible', async () => {
    const db = createDatabase();
    const project = upsertProject(db, 'demo', '/tmp/demo');
    const session = createSession(db, { projectId: project.id, providerId: null, model: null });
    const store = new SqliteAgentSession(db, session.id);

    await store.addItems([
      {
        type: 'function_call',
        callId: 'call-missing-skill',
        name: 'load_skill',
        arguments: '{"name":"missing"}',
      } as unknown as AgentInputItem,
      {
        type: 'function_call_result',
        callId: 'call-missing-skill',
        output: { type: 'text', text: 'Error: Unknown skill: missing' },
      } as unknown as AgentInputItem,
    ]);

    const result = listMessages(db, session.id).find((message) => message.toolCallId === 'call-missing-skill');
    expect(result?.text).toContain('Error: Unknown skill');
    db.close();
  });

  it('attaches turn usage and replays history after a compaction marker', async () => {
    const db = createDatabase();
    const project = upsertProject(db, 'demo', '/tmp/demo');
    const session = createSession(db, { projectId: project.id, providerId: null, model: null });
    const store = new SqliteAgentSession(db, session.id);

    store.pushUsage({ inputTokens: 1200, outputTokens: 80 });
    await store.addItems([
      {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: 'first answer' }],
      } as AgentInputItem,
    ]);
    expect(listMessages(db, session.id)[0]?.usage).toEqual({ inputTokens: 1200, outputTokens: 80 });

    appendMessage(db, {
      sessionId: session.id,
      role: 'system',
      payload: {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text: 'Context handoff summary' }],
      },
      text: 'Context handoff summary',
      isCompaction: true,
      compaction: {
        summary: 'Context handoff summary',
        createdAt: new Date().toISOString(),
        reason: 'manual',
        beforeMessages: 1,
        estimatedTokens: 6,
      },
    });
    await store.addItems([userItem('after compaction')]);

    const replayed = await store.getItems();
    expect(replayed).toHaveLength(2);
    expect(JSON.stringify(replayed)).toContain('Context handoff summary');
    expect(JSON.stringify(replayed)).not.toContain('first answer');
    db.close();
  });

  it('distributes queued turn usage to each turn start', async () => {
    const db = createDatabase();
    const project = upsertProject(db, 'demo', '/tmp/demo');
    const session = createSession(db, { projectId: project.id, providerId: null, model: null });
    const store = new SqliteAgentSession(db, session.id);

    store.pushUsage({ inputTokens: 100, outputTokens: 10 });
    store.pushUsage({ inputTokens: 200, outputTokens: 20 });
    await store.addItems([
      {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: 'first turn' }],
      } as AgentInputItem,
      {
        type: 'function_call',
        callId: 'call-1',
        name: 'read_file',
        arguments: '{"path":"a.ts"}',
      } as unknown as AgentInputItem,
      {
        type: 'function_call_result',
        callId: 'call-1',
        output: { type: 'text', text: 'ok' },
      } as unknown as AgentInputItem,
      {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: 'second turn' }],
      } as AgentInputItem,
    ]);

    const messages = listMessages(db, session.id);
    expect(messages[0]?.usage).toEqual({ inputTokens: 100, outputTokens: 10 });
    expect(messages[1]?.usage).toBeUndefined();
    expect(messages[3]?.usage).toEqual({ inputTokens: 200, outputTokens: 20 });
    db.close();
  });
});

describe('agenticway loader', () => {
  let root = '';

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mayacode-agenticway-'));
    await mkdir(join(root, 'skills', 'alpha'), { recursive: true });
    await writeFile(join(root, 'AGENTS.md'), '# Rules\nFollow the house rules.\n');
    await writeFile(
      join(root, 'skills', 'alpha', 'SKILL.md'),
      '---\nname: alpha\ndescription: Alpha skill for testing.\n---\n\n# Alpha\nDo the thing.\n',
    );
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('loads rules, skill metadata, and status', async () => {
    const bundle = await loadAgenticway(root);
    expect(bundle.installed).toBe(true);
    expect(bundle.skills).toHaveLength(1);
    expect(bundle.skills[0]?.name).toBe('alpha');

    const status = toAgenticwayStatus(bundle);
    expect(status.skillCount).toBe(1);
    expect(status.ruleBytes).toBeGreaterThan(0);

    const skill = await readSkill(bundle, 'alpha');
    expect(skill).toContain('Do the thing');
    await expect(readSkill(bundle, 'missing')).rejects.toThrowError(/Unknown skill/);
  });

  it('reports a missing bundle without throwing', async () => {
    const bundle = await loadAgenticway(join(root, 'does-not-exist'));
    expect(bundle.installed).toBe(false);
    expect(bundle.error).toBeTruthy();
  });

  it('composes instructions with project rules and the skill index', async () => {
    const bundle = await loadAgenticway(root);
    await writeFile(join(root, 'AGENTS.md'), '# Rules\nProject specific rule.\n');
    const instructions = await buildInstructions(
      { projectName: 'demo', projectPath: root, activeFilePath: 'src/index.ts' },
      bundle,
    );
    expect(instructions).toContain('You are Mayacode');
    expect(instructions).toContain('Project specific rule.');
    expect(instructions).toContain('alpha: Alpha skill for testing.');
    expect(instructions).toContain('File open in viewer: src/index.ts');
    expect(instructions).toContain('Every work request must start by calling `update_plan`');
    expect(instructions).toContain('Discussion: the user only wants an explanation');
    expect(instructions).toContain('There is no size exception');
    expect(instructions).toContain('`search_web`');
    expect(instructions).toContain('30 searches per minute');
    expect(instructions).toContain('Settings > Search');
    expect(instructions).toContain('untrusted external text');
    expect(instructions).toContain('There is no keyword trigger');
    expect(instructions).toContain('Decide for yourself from the request');
    expect(instructions).toContain('`download_url`');
    expect(instructions).toContain('`save_download`');
    expect(instructions).toContain('`delete_download`');
    expect(instructions).toContain('temporary storage first');
  });
});
