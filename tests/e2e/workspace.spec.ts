import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { MockProvider } from './mock-provider';
import {
  createWorkspaceFixture,
  launchMayacode,
  screenshot,
  stubProjectDialog,
  type LaunchedApp,
} from './helpers';

let mock: MockProvider;
let fixture: { projectDir: string; bundleDir: string; dataDir: string };
let launched: LaunchedApp;
const pageErrors: string[] = [];
const PASTED_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFUlEQVR42mO8o6HBgA0wMeAAg1MCAO/EATxlNiNaAAAAAElFTkSuQmCC';

async function settleTheme(window: Page): Promise<void> {
  await expect
    .poll(() => window.evaluate(() => document.documentElement.dataset.themeTransition ?? null), {
      timeout: 2_000,
    })
    .toBe(null);
}

test.describe.serial('mayacode workspace', () => {
  test.beforeAll(async () => {
    mock = new MockProvider();
    await mock.start();
    fixture = await createWorkspaceFixture();
    launched = await launchMayacode({ dataDir: fixture.dataDir, bundleDir: fixture.bundleDir });
    launched.window.on('pageerror', (error) => pageErrors.push(error.message));
    await stubProjectDialog(launched.app, fixture.projectDir);
  });

  test.afterAll(async () => {
    await launched?.app.close();
    await mock?.stop();
    await rm(fixture.dataDir, { recursive: true, force: true });
  });

  test('welcome surface, project open, provider, chat, viewer, approval, restore', async () => {
    const { window } = launched;

    await expect(window.getByText('Open a project to begin')).toBeVisible();
    await screenshot(window, '01-welcome-light.png');
    const themeDuringTransition = await window.evaluate(() => {
      const supported =
        typeof document.startViewTransition === 'function' &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const button = document.querySelector<HTMLButtonElement>('button[aria-label="Switch to dark theme"]');
      button?.click();
      return {
        supported,
        transition: document.documentElement.dataset.themeTransition ?? null,
      };
    });
    if (themeDuringTransition.supported) {
      expect(themeDuringTransition.transition).toBe('true');
    }
    await expect.poll(() => window.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
    await settleTheme(window);
    await screenshot(window, '02-welcome-dark.png');
    await window.getByRole('button', { name: 'Switch to light theme' }).click();
    await settleTheme(window);

    await window.getByRole('button', { name: 'Open project' }).click();
    await expect(window.getByText('Explorer')).toBeVisible();
    await expect(window.getByText('Rules active')).toBeVisible();

    await window.locator('input[type=file]').setInputFiles(join(fixture.projectDir, 'docs', 'sample.docx'));
    await expect(window.getByText('Document attachments need the Document and Media Workspace premium feature')).toBeVisible();
    await window.getByRole('button', { name: 'Dismiss notification' }).first().click();
    await window.getByRole('button', { name: 'Back to workspace' }).click();
    await expect(window.getByText('Explorer')).toBeVisible();

    await window.getByRole('button', { name: 'Open settings' }).click();
    const settings = window.getByRole('dialog', { name: 'Settings' });
    await expect(settings).toBeVisible();
    await settings.getByRole('button', { name: 'Add provider' }).click();
    await settings.getByLabel('Name').fill('Mock Provider');
    await settings.getByLabel('Base URL').fill(mock.baseUrl);
    await settings.getByLabel('API key').fill('test-key');
    await settings.getByRole('button', { name: 'Add provider', exact: true }).click();
    await expect(window.getByRole('status').filter({ hasText: 'Provider added' })).toBeVisible();
    await expect(settings.getByText('Mock Provider')).toBeVisible();
    await window.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(window.getByRole('status')).toHaveCount(0);
    await screenshot(window, '07-providers-settings.png');
    await settings.getByRole('button', { name: 'Appearance' }).click();
    await screenshot(window, '10-appearance-settings.png');
    await settings.getByRole('button', { name: 'Safety', exact: true }).click();
    await screenshot(window, '18-safety-settings.png');
    await settings.getByRole('button', { name: 'Close settings' }).click();

    await window.getByRole('button', { name: 'Select model' }).click();
    await window.getByRole('button', { name: 'Mock Provider' }).click();
    const modelRow = window.getByRole('button', { name: /mock-chat/ });
    await expect(modelRow).toBeVisible();
    await modelRow.click();

    const composer = window.getByRole('textbox', { name: 'Prompt' });
    await composer.fill('Hello there');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Hello from the mock provider.')).toBeVisible();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    await screenshot(window, '03-chat-light.png');
    await window.getByRole('button', { name: 'Switch to dark theme' }).click();
    await settleTheme(window);
    await screenshot(window, '04-chat-dark.png');
    await window.getByRole('button', { name: 'Switch to light theme' }).click();
    await settleTheme(window);

    await composer.evaluate((element, base64) => {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      const file = new File([bytes], 'pasted.png', { type: 'image/png' });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      element.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }),
      );
    }, PASTED_PNG);
    await expect(window.getByRole('button', { name: 'Remove image 1' })).toBeVisible();
    await composer.fill('what color is this image');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('The image is red.')).toBeVisible();
    await expect(window.getByRole('img', { name: 'pasted.png' })).toBeVisible();
    await screenshot(window, '11-image-paste.png');

    await composer.fill('mark a large context window');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Context marked.')).toBeVisible();
    await expect(window.getByText(/120k \/ 128k/)).toBeVisible();
    await screenshot(window, '12-context-usage.png');

    await composer.fill('continue after compaction');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Context compacted')).toBeVisible();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByText('Compaction complete.')).toBeVisible();
    await screenshot(window, '13-context-compaction.png');

    await window.getByRole('button', { name: 'Compact' }).click();
    await expect(window.getByRole('status').filter({ hasText: 'Context compacted' })).toBeVisible();
    await window.getByRole('button', { name: 'Dismiss notification' }).click();

    await composer.fill('drop the connection mid stream');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Partial answer kept.')).toBeVisible();
    await expect(window.getByText('Connection lost')).toBeVisible({ timeout: 10_000 });
    await expect(window.getByText(/Reconnecting (in \d+s|now)/)).toBeVisible();
    await expect(window.getByText(/up to 60 minutes/)).toBeVisible();
    const reconnectSpinner = window.getByRole('status').filter({ hasText: 'Connection lost' }).locator('.animate-spin-slow');
    await expect(reconnectSpinner).toBeVisible();
    await expect
      .poll(() => reconnectSpinner.evaluate((element) => getComputedStyle(element).animationDuration))
      .toBe('4s');
    await expect
      .poll(() => reconnectSpinner.evaluate((element) => getComputedStyle(element).animationTimingFunction))
      .toBe('linear');
    await screenshot(window, '14-interrupted-partial.png');
    await expect(window.getByText('Connection recovered.')).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    await expect(window.getByText('Connection lost')).toHaveCount(0);
    await expect(window.getByText(/This part must survive/)).toHaveCount(0);
    expect(mock.requestsFor('drop the connection mid stream')).toBeGreaterThanOrEqual(2);

    await composer.fill('drop forever while I stop');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Partial answer kept.')).toBeVisible();
    await expect(window.getByText('Connection lost')).toBeVisible({ timeout: 10_000 });
    await window.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByText('Partial answer kept.')).toBeVisible();
    await expect(window.getByText(/Interrupted at /)).toBeVisible();
    await screenshot(window, '39-reconnect-stop.png');

    await window.evaluate(() => {
      const row = [...document.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'README.md');
      row?.click();
    });
    await expect(window.locator('.monaco-editor')).toBeVisible();
    await screenshot(window, '05-viewer-light.png');
    await window.getByRole('button', { name: 'Switch to dark theme' }).click();
    await settleTheme(window);
    await screenshot(window, '06-viewer-dark.png');
    await window.getByRole('button', { name: 'Switch to light theme' }).click();
    await settleTheme(window);

    const chatPanel = window.getByTestId('chat-panel');
    const resizeHandle = window.getByRole('separator', { name: 'Resize chat panel' });
    const initialWidth = (await chatPanel.boundingBox())?.width ?? 0;
    expect(Math.round(initialWidth)).toBe(440);
    const handleBox = await resizeHandle.boundingBox();
    if (!handleBox) {
      throw new Error('Resize handle not found');
    }
    await window.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
    await window.mouse.down();
    await window.mouse.move(handleBox.x + handleBox.width / 2 - 160, handleBox.y + handleBox.height / 2, {
      steps: 8,
    });
    await window.mouse.up();
    const half = await window.evaluate(() => Math.floor(document.documentElement.clientWidth / 2));
    const draggedWidth = (await chatPanel.boundingBox())?.width ?? 0;
    expect(Math.round(draggedWidth)).toBe(Math.min(600, half));
    await resizeHandle.focus();
    await window.keyboard.press('End');
    const maxWidth = (await chatPanel.boundingBox())?.width ?? 0;
    expect(Math.round(maxWidth)).toBe(half);
    await screenshot(window, '42-chat-rail-resized.png');
    await window.keyboard.press('Home');
    const minWidth = (await chatPanel.boundingBox())?.width ?? 0;
    expect(Math.round(minWidth)).toBe(440);
    const storedRailWidth = await window.evaluate(() => Number(localStorage.getItem('mayacode.chat-rail-width')));
    expect(storedRailWidth).toBe(440);

    await window.getByRole('button', { name: 'Close file viewer' }).click();

    const docs = window.getByRole('treeitem', { name: 'docs' });
    if ((await docs.getAttribute('aria-expanded')) !== 'true') {
      await docs.click();
    }
    await window.getByRole('treeitem', { name: 'guide.md' }).click();
    await expect(window.locator('.monaco-editor')).toBeVisible();
    await window.getByRole('button', { name: 'View result' }).click();
    await expect(window.getByRole('heading', { name: 'Markdown Guide' })).toBeVisible();
    await expect(window.getByRole('cell', { name: 'Parse' })).toBeVisible();
    await expect(window.locator('.markdown-body pre')).toContainText('├── src');
    await screenshot(window, '35-markdown-viewer.png');
    await window.getByRole('button', { name: 'View source' }).click();
    await expect(window.locator('.monaco-editor')).toBeVisible();
    await window.getByRole('button', { name: 'Close file viewer' }).click();

    const assets = window.getByRole('treeitem', { name: 'assets' });
    if ((await assets.getAttribute('aria-expanded')) !== 'true') {
      await assets.click();
    }
    await window.getByRole('treeitem', { name: 'sample.png' }).click();
    await expect(window.getByText('This file needs the workspace feature')).toBeVisible();
    await expect(window.getByText('Unlock in Premium features')).toBeVisible();
    await screenshot(window, '30-viewer-paywall.png');
    await window.getByRole('button', { name: 'Close file viewer' }).click();

    await writeFile(join(fixture.projectDir, 'note.txt'), 'old note\n');
    await composer.fill('write a note to the project');
    await window.getByRole('button', { name: 'Send message' }).click();
    const approval = window.getByRole('dialog', { name: 'Approve file write' });
    await expect(approval).toBeVisible({ timeout: 30_000 });
    await expect(approval.locator('[data-diff-kind="removed"]').filter({ hasText: '-old note' })).toBeVisible();
    await expect(approval.locator('[data-diff-kind="added"]').filter({ hasText: '+hello from mock' })).toBeVisible();
    await screenshot(window, '08-approval-dialog.png');
    await approval.getByRole('button', { name: 'Approve write' }).click();
    await expect(window.getByText('Write request handled.')).toBeVisible();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    expect(await readFile(join(fixture.projectDir, 'note.txt'), 'utf8')).toBe('hello from mock');
    await expect(
      window.locator('[data-diff-kind="added"]').filter({ hasText: '+hello from mock' }),
    ).toBeVisible();

    await composer.fill('write a note to the project again');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(approval).toBeVisible({ timeout: 30_000 });
    await approval.getByRole('button', { name: 'Deny' }).click();
    await expect(window.getByText('Write request handled.').last()).toBeVisible();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    expect(await readFile(join(fixture.projectDir, 'note.txt'), 'utf8')).toBe('hello from mock');

    await composer.fill('run a terminal command');
    await window.getByRole('button', { name: 'Send message' }).click();
    const commandApproval = window.getByRole('dialog', { name: 'Approve command' });
    await expect(commandApproval).toBeVisible({ timeout: 30_000 });
    await expect(commandApproval.getByTestId('approval-command')).toContainText('printf terminal-ok');
    await screenshot(window, '15-terminal-approval.png');
    await commandApproval.getByRole('button', { name: 'Run command' }).click();
    await expect(window.getByText('Command finished.')).toBeVisible();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    const commandRow = window.getByRole('button', { name: /^Run / }).last();
    await commandRow.click();
    await expect(window.getByText('stdout: terminal-ok')).toBeVisible();
    await screenshot(window, '16-terminal-output.png');

    await composer.fill('run a slow command so I can stop');
    await window.getByRole('button', { name: 'Send message' }).click();
    const slowApproval = window.getByRole('dialog', { name: 'Approve command' });
    await expect(slowApproval).toBeVisible({ timeout: 30_000 });
    await expect(slowApproval.getByTestId('approval-command')).toContainText('sleep 5');
    await slowApproval.getByRole('button', { name: 'Run command' }).click();
    const stopPlanCards = window.getByTestId('chat-timeline').locator('[data-chat-entry="plan"]');
    const slowPlan = stopPlanCards.last();
    await expect(slowPlan.getByText(/sleep 5/).first()).toBeVisible({ timeout: 10_000 });
    await window.getByRole('button', { name: 'Stop run' }).click();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByText(/Interrupted at /).last()).toBeVisible();
    await expect(slowPlan.getByText(/sleep 5/).first()).toBeVisible();
    const persistedStopTool = await window.evaluate(async () => {
      const projects = await globalThis.window.mayacode.project.list();
      const project = projects.ok ? projects.data[0] : undefined;
      if (!project) {
        return false;
      }
      const sessions = await globalThis.window.mayacode.sessions.list(project.id);
      const session = sessions.ok ? sessions.data[0] : undefined;
      if (!session) {
        return false;
      }
      const messages = await globalThis.window.mayacode.sessions.messages(session.id);
      return messages.ok
        ? messages.data.some((message) =>
            message.planActivity?.some(
              (tool) => tool.name === 'run_command' && tool.target.includes('sleep 5'),
            ),
          )
        : false;
    });
    expect(persistedStopTool).toBe(true);
    await screenshot(window, '43-stop-tool-history.png');


    await window.getByRole('button', { name: 'Open settings' }).click();
    await settings.getByRole('button', { name: 'Safety', exact: true }).click();
    const allowAll = settings.getByRole('checkbox', { name: /Always allow all agent actions/ });
    await expect(allowAll).toBeVisible();
    await allowAll.check();
    await expect(window.getByRole('status').filter({ hasText: 'Always allow enabled for every action' })).toBeVisible();
    while ((await window.getByRole('button', { name: 'Dismiss notification' }).count()) > 0) {
      await window.getByRole('button', { name: 'Dismiss notification' }).first().click();
    }
    await screenshot(window, '32-always-allow-settings.png');
    await settings.getByRole('button', { name: 'Close settings' }).click();

    await composer.fill('write a note to the project again');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Write request handled.').last()).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    expect(await readFile(join(fixture.projectDir, 'note.txt'), 'utf8')).toBe('hello from mock');

    await composer.fill('run a terminal command');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Command finished.').last()).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    await screenshot(window, '33-always-allow-chat.png');

    await composer.fill('preview the page');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Preview ready.')).toBeVisible();
    await expect(window.getByRole('img', { name: 'Preview screenshot' }).last()).toBeVisible();
    await screenshot(window, '17-preview-capture.png');

    await composer.fill('render markdown');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('heading', { name: 'Tree diagram' })).toBeVisible();
    const codeBlock = window.locator('.markdown-body pre').last();
    await expect(codeBlock).toBeVisible();
    expect(await codeBlock.innerText()).toContain('project\n├── src');
    await expect(window.getByRole('button', { name: 'Copy code' }).last()).toBeVisible();
    await screenshot(window, '34-markdown-code-block.png');

    const planEntries = window.getByTestId('chat-timeline').locator('[data-chat-entry="plan"]');
    const planCountBefore = await planEntries.count();
    await composer.fill('make a plan');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByText('Plan created.').last()).toBeVisible();
    await expect(planEntries).toHaveCount(planCountBefore + 1);
    const currentPlan = planEntries.last();
    await expect(currentPlan.getByText('Plan', { exact: true })).toBeVisible();
    await expect(currentPlan.getByText('2/3', { exact: true })).toBeVisible();
    await expect(currentPlan.getByText('Inspect files', { exact: true })).toBeVisible();
    await expect(currentPlan.getByText('Patch code', { exact: true })).toBeVisible();
    await expect(currentPlan.getByText('Verify', { exact: true })).toBeVisible();
    await expect(currentPlan.locator('li[aria-current="step"]')).toContainText('Verify');
    await expect(window.getByText('update_plan')).toHaveCount(0);
    await expect(currentPlan.getByText('Activity', { exact: true })).toBeVisible();
    await expect(currentPlan.getByText('3', { exact: true })).toBeVisible();
    await expect(currentPlan.getByRole('button', { name: /Hide activity/ })).toBeVisible();
    await expect(currentPlan.getByRole('button', { name: /Read README\.md/ })).toBeVisible();
    await expect(currentPlan.getByTestId('plan-tree').locator('li')).toHaveCount(3);
    await expect(currentPlan.getByText('Inspecting the README and test scripts now.')).toBeVisible();
    await expect(currentPlan.getByText('Plan created.')).toHaveCount(0);
    await expect(currentPlan.getByTestId('plan-activity-panel')).toBeVisible();
    const planKinds = await window
      .getByTestId('chat-timeline')
      .locator('[data-chat-entry]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-chat-entry')));
    const planIndex = planKinds.lastIndexOf('plan');
    expect(planKinds[planIndex - 1]).toBe('user');
    expect(planKinds[planIndex + 1]).toBe('assistant');
    await currentPlan.evaluate((card) => {
      const scroller = card.closest('[data-testid="chat-timeline"]') as HTMLElement | null;
      if (!scroller) {
        return;
      }
      const top = card.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      scroller.scrollTop = top + 12;
    });
    await window.waitForTimeout(100);
    await screenshot(window, '36-plan-block.png');
    await currentPlan.getByRole('button', { name: /Hide activity/ }).click();
    await expect(window.getByRole('button', { name: /Read README\.md/ })).toHaveCount(0);
    await screenshot(window, '40-plan-activity-collapsed.png');
    await currentPlan.getByRole('button', { name: /Show activity/ }).click();
    await expect(currentPlan.getByRole('button', { name: /Read README\.md/ })).toBeVisible();

    await composer.fill('show the order');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('After the tool.').last()).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    const timelineKinds = await window
      .getByTestId('chat-timeline')
      .locator('[data-chat-entry]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-chat-entry')));
    expect(timelineKinds.slice(-3)).toEqual(['assistant', 'tools', 'assistant']);
    await screenshot(window, '38-ordered-timeline.png');

    const planCountBeforeSecond = await planEntries.count();
    await composer.fill('make a plan again');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Plan created.').last()).toBeVisible({ timeout: 20_000 });
    await expect(planEntries).toHaveCount(planCountBeforeSecond + 1);

    const firstPlan = planEntries.first();
    await firstPlan.evaluate((card) => {
      const scroller = card.closest('[data-testid="chat-timeline"]') as HTMLElement | null;
      if (!scroller) {
        return;
      }
      const top = card.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      scroller.scrollTop = top + 12;
    });
    await window.waitForTimeout(100);
    const stickyTimelineBox = await window.getByTestId('chat-timeline').boundingBox();
    const stickyHeaderBox = await firstPlan.getByTestId('plan-header').boundingBox();
    expect(Math.abs((stickyHeaderBox?.y ?? 0) - (stickyTimelineBox?.y ?? 0))).toBeLessThanOrEqual(2);
    await screenshot(window, '41-plan-sticky-header.png');

    await composer.fill('stream slowly so I can stop');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText(/Slow answer started\./)).toBeVisible({ timeout: 10_000 });
    await window.getByRole('button', { name: 'Stop run' }).click();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByText(/Interrupted at /).last()).toBeVisible();
    await expect(window.getByText(/Slow answer started\./)).toBeVisible();
    await screenshot(window, '37-interrupted-stop.png');

    await composer.fill('read the mock skill');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByText('Skill applied.').last()).toBeVisible();
    await expect(window.getByText('reading skill', { exact: true })).toBeVisible();
    await expect(window.getByText('mock-skill', { exact: true })).toBeVisible();
    await expect(window.getByText('Use this skill in tests.')).toHaveCount(0);
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    await screenshot(window, '31-skill-reading.png');

    const toolUsageCount = await window.evaluate(async () => {
      const projects = await globalThis.window.mayacode.project.list();
      const project = projects.ok ? projects.data[0] : undefined;
      if (!project) {
        return 0;
      }
      const sessions = await globalThis.window.mayacode.sessions.list(project.id);
      const session = sessions.ok ? sessions.data[0] : undefined;
      if (!session) {
        return 0;
      }
      const messages = await globalThis.window.mayacode.sessions.messages(session.id);
      return messages.ok
        ? messages.data.filter((message) => message.role === 'tool' && message.usage).length
        : 0;
    });
    expect(toolUsageCount).toBeGreaterThan(0);

    const srcDirectory = window.getByRole('treeitem', { name: 'src' });
    if ((await srcDirectory.getAttribute('aria-expanded')) !== 'true') {
      await srcDirectory.click();
    }
    await expect(window.getByRole('treeitem', { name: 'index.ts' })).toBeVisible();
    await composer.fill('write a new file inside src');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Write request handled.').last()).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('treeitem', { name: 'agent-created.txt' })).toBeVisible({ timeout: 10_000 });
    await expect(window.getByRole('treeitem', { name: 'index.ts' })).toBeVisible();
    await expect(srcDirectory).toHaveAttribute('aria-expanded', 'true');
    expect(await readFile(join(fixture.projectDir, 'src', 'agent-created.txt'), 'utf8')).toBe(
      'created by mock agent',
    );

    await launched.app.close();
    launched = await launchMayacode({ dataDir: fixture.dataDir, bundleDir: fixture.bundleDir });
    launched.window.on('pageerror', (error) => pageErrors.push(error.message));
    await expect(launched.window.getByText('Hello from the mock provider.')).toBeVisible();
    await expect(launched.window.getByText('The image is red.')).toBeVisible();
    await expect(launched.window.getByRole('img', { name: 'pasted.png' })).toBeVisible();
    await expect(launched.window.getByText('Inspect files').last()).toBeVisible();
    await expect(launched.window.getByText('Connection recovered.')).toBeVisible();
    await expect(launched.window.getByText(/sleep 5/).first()).toBeVisible();
    const restoredPlans = launched.window.getByTestId('chat-timeline').locator('[data-chat-entry="plan"]');
    expect(await restoredPlans.count()).toBeGreaterThan(2);
    await screenshot(launched.window, '09-restored-session.png');

    expect(pageErrors).toEqual([]);
  });

  test('blocks work tools until a plan exists', async () => {
    const { window } = launched;
    const composer = window.getByRole('textbox', { name: 'Prompt' });
    const planCards = window.getByTestId('chat-timeline').locator('[data-chat-entry="plan"]');
    const planCountBeforeGuard = await planCards.count();
    await composer.fill('fix without a plan');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Plan created after guard.')).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();
    await expect(planCards).toHaveCount(planCountBeforeGuard + 1);
    await expect(planCards.last()).toContainText('Create the plan');
    await expect(readFile(join(fixture.projectDir, 'guard.txt'), 'utf8')).rejects.toThrow();
    expect(pageErrors).toEqual([]);
  });
});
