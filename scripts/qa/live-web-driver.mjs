import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';

const KEY = process.env.MAYACODE_LIVE_KEY;
const PROJECT = process.env.MAYACODE_LIVE_PROJECT;
const PROMPT_FILE = process.env.MAYACODE_LIVE_PROMPT_FILE;
const MODEL = process.env.MAYACODE_LIVE_MODEL ?? 'deepseek-v4.1-flash';
const BINARY = process.env.MAYACODE_APP_BINARY ?? '/opt/Mayacode/mayacode';
const TIMEOUT_MINUTES = Number(process.env.MAYACODE_LIVE_TIMEOUT_MINUTES ?? '20');
const SHOT = process.env.MAYACODE_LIVE_SHOT;

if (!KEY) throw new Error('Set MAYACODE_LIVE_KEY');
if (!PROJECT) throw new Error('Set MAYACODE_LIVE_PROJECT to an existing project directory');
if (!PROMPT_FILE) throw new Error('Set MAYACODE_LIVE_PROMPT_FILE');
if (!existsSync(BINARY)) throw new Error(`Mayacode binary not found: ${BINARY}`);

const prompt = (await readFile(PROMPT_FILE, 'utf8')).trim();
if (prompt.length === 0) throw new Error('Prompt file is empty');

const dataRoot = await mkdtemp(join(tmpdir(), 'mayacode-live-'));
const agenticway =
  process.env.MAYACODE_AGENTICWAY_HOME ?? join(homedir(), '.local', 'share', 'mayaagenticway');

const app = await _electron.launch({
  executablePath: BINARY,
  timeout: 30_000,
  env: {
    ...process.env,
    DISPLAY: process.env.DISPLAY ?? ':0',
    XDG_DATA_HOME: join(dataRoot, 'data'),
    XDG_CONFIG_HOME: join(dataRoot, 'config'),
    XDG_STATE_HOME: join(dataRoot, 'state'),
    ...(existsSync(agenticway) ? { MAYACODE_AGENTICWAY_HOME: agenticway } : {}),
  },
});

const page = await app.firstWindow();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
await page.waitForTimeout(2200);

if ((await page.getByText('Open a project to begin').count()) > 0) {
  await app.evaluate(({ dialog }, directory) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [directory] });
  }, PROJECT);
  await page.getByRole('button', { name: 'Open project' }).click();
  await page.waitForTimeout(1800);
}

const setup = await page.evaluate(async ({ key, model }) => {
  const providers = await window.mayacode.providers.list();
  const provider = providers.data.find((item) => item.presetKey === 'opencode-go');
  if (!provider) throw new Error('Go provider preset is missing');
  const updated = await window.mayacode.providers.update(provider.id, { apiKey: key });
  if (!updated.ok) throw new Error(updated.error.message);
  const models = await window.mayacode.providers.models(provider.id, true);
  if (!models.ok) throw new Error(models.error.message);
  if (!models.data.some((item) => item.id === model)) throw new Error(`Model ${model} is not available`);
  const projects = await window.mayacode.project.list();
  const project = projects.data[0];
  if (!project) throw new Error('Project did not open');
  const sessions = await window.mayacode.sessions.list(project.id);
  const session = sessions.data[0];
  if (!session) throw new Error('No session was created');
  const selection = await window.mayacode.sessions.updateSelection(session.id, provider.id, model);
  if (!selection.ok) throw new Error(selection.error.message);
  return { provider: provider.name, model, contextWindow: selection.data.contextWindow };
}, { key: KEY, model: MODEL });

await page.reload();
await page.waitForTimeout(2200);

const composer = page.getByRole('textbox', { name: 'Prompt' });
await composer.fill(prompt);
await page.getByRole('button', { name: 'Send message' }).click();

const stop = page.getByRole('button', { name: 'Stop run' });
await stop.waitFor({ state: 'visible', timeout: 60_000 });
const started = Date.now();
const deadline = started + TIMEOUT_MINUTES * 60_000;
let approvals = 0;
let timedOut = false;

while (Date.now() < deadline) {
  const dialog = page.getByRole('dialog', { name: /Approve file write|Approve command/ });
  if (await dialog.isVisible().catch(() => false)) {
    const write = dialog.getByRole('button', { name: 'Approve write' });
    const command = dialog.getByRole('button', { name: 'Run command' });
    if (await write.isVisible().catch(() => false)) {
      await write.click();
    } else if (await command.isVisible().catch(() => false)) {
      await command.click();
    }
    approvals += 1;
  }
  if (!(await stop.isVisible().catch(() => false))) {
    break;
  }
  await page.waitForTimeout(350);
}

if (await stop.isVisible().catch(() => false)) {
  timedOut = true;
  await stop.click();
  await page.waitForTimeout(1200);
}

await page.waitForTimeout(1500);
if (SHOT) {
  await page.screenshot({ path: SHOT, scale: 'css' });
}

const summary = await page.evaluate(async () => {
  const projects = await window.mayacode.project.list();
  const project = projects.data[0];
  const sessions = project ? await window.mayacode.sessions.list(project.id) : null;
  const session = sessions?.ok ? sessions.data[0] : undefined;
  const messages = session ? await window.mayacode.sessions.messages(session.id) : null;
  return {
    contextTokens: session?.contextTokens ?? 0,
    contextWindow: session?.contextWindow ?? null,
    messages: messages?.ok
      ? {
          total: messages.data.length,
          withUsage: messages.data.filter((message) => message.usage).length,
          toolWithUsage: messages.data.filter((message) => message.role === 'tool' && message.usage).length,
          interrupted: messages.data.filter((message) => message.interrupted).length,
        }
      : null,
  };
});

console.log(
  JSON.stringify(
    {
      ...setup,
      approvals,
      timedOut,
      seconds: Math.round((Date.now() - started) / 1000),
      summary,
      pageErrors,
      dataRoot,
    },
    null,
    2,
  ),
);

await app.close();
if (timedOut) process.exitCode = 1;
