import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { createWorkspaceFixture, launchMayacode, screenshot, stubProjectDialog, type LaunchedApp } from './helpers';
import { startFakePlatform, type FakePlatform } from './fake-platform';

let fake: FakePlatform;
let fixture: { projectDir: string; bundleDir: string; dataDir: string };
let launched: LaunchedApp;
const pageErrors: string[] = [];

test.describe.serial('platform skills', () => {
  test.beforeAll(async () => {
    fake = await startFakePlatform();
    fixture = await createWorkspaceFixture();
    launched = await launchMayacode({ dataDir: fixture.dataDir, bundleDir: fixture.bundleDir, platformUrl: fake.baseUrl });
    launched.window.on('pageerror', (error) => pageErrors.push(error.message));
    await launched.app.evaluate(({ shell }, baseUrl) => {
      shell.openExternal = async (url: string) => {
        const target = new URL(url);
        if (!url.startsWith(`${baseUrl}/connect`)) {
          return;
        }
        const redirectUri = target.searchParams.get('redirect_uri');
        const state = target.searchParams.get('state');
        if (!redirectUri || !state) {
          throw new Error('Missing redirect URI or state');
        }
        await fetch(`${redirectUri}?code=fake-code&state=${state}`);
      };
    }, fake.baseUrl);
    await launched.window.waitForLoadState('domcontentloaded');
  });

  test.afterAll(async () => {
    await launched?.app.close();
    await fake?.close();
  });

  test('login, install, and revoke premium access', async () => {
    const { window } = launched;
    await window.getByRole('button', { name: 'Open skills' }).click();
    await expect(window.getByText('Sign in to unlock premium skills and features')).toBeVisible();
    await screenshot(window, '19-platform-skills-signed-out.png');

    await window.getByRole('button', { name: 'Continue with Google' }).click();
    await expect(window.getByText('Signed in as E2E Buyer')).toBeVisible({ timeout: 20_000 });
    await expect(window.getByLabel('Signed in as E2E Buyer')).toBeVisible();
    await expect(window.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /img-src 'self' data: blob: https:/);
    await expect(window.getByRole('heading', { name: 'Premium features', exact: true })).toBeVisible();
    await expect(window.getByRole('heading', { name: 'Premium skills', exact: true })).toBeVisible();
    const workspaceCard = window.locator('article').filter({ hasText: 'Document and Media Workspace' });
    await expect(workspaceCard.getByRole('heading', { name: 'Document and Media Workspace' })).toBeVisible();
    await expect(window.getByRole('heading', { name: 'E2E Premium' })).toBeVisible();
    await expect(workspaceCard.getByText('Premium feature')).toBeVisible();
    await expect(workspaceCard.getByRole('button', { name: 'Install' })).toHaveCount(0);
    await expect(workspaceCard.getByText(/Active in workspace\. Paid viewers/)).toBeVisible();
    await expect(workspaceCard.getByRole('button', { name: 'Extend' })).toBeVisible();
    await screenshot(window, '20-platform-skills-signed-in.png');

    const premiumCard = window.locator('article').filter({ hasText: 'E2E Premium' });
    await premiumCard.getByRole('button', { name: 'Install' }).click();
    await expect(premiumCard.getByRole('button', { name: 'Uninstall' })).toBeVisible({ timeout: 20_000 });
    await screenshot(window, '21-platform-skills-installed.png');

    const installedPath = join(fixture.dataDir, 'data', 'mayacode', 'premium-skills', 'skl_e2e_premium', 'SKILL.md');
    expect(await readFile(installedPath, 'utf8')).toContain('E2E Premium');
    expect(fake.installs).toHaveLength(1);

    fake.setAccess('none');
    await window.evaluate(() => {
      globalThis.dispatchEvent(new Event('focus'));
    });
    await expect(window.getByRole('button', { name: 'Try 7 days' })).toBeVisible({ timeout: 20_000 });
    await expect(premiumCard.getByRole('button', { name: 'Uninstall' })).toHaveCount(0);
    await screenshot(window, '22-platform-skills-revoked.png');
    await expect(readFile(installedPath, 'utf8')).rejects.toThrow();

    fake.setAccess('paid');
    await window.getByRole('button', { name: 'Back to workspace' }).click();
    await window.getByRole('button', { name: 'Open skills' }).click();
    await expect(premiumCard.getByRole('button', { name: 'Install' })).toBeVisible({ timeout: 20_000 });

    expect(pageErrors).toEqual([]);
  });

  test('paid document and media viewers render locally', async () => {
    const { window } = launched;
    await stubProjectDialog(launched.app, fixture.projectDir);
    await window.getByRole('button', { name: 'Back to workspace' }).click();
    await window.getByRole('button', { name: 'Open project' }).click();
    await expect(window.getByText('Explorer')).toBeVisible();

    const open = async (directory: string, file: string): Promise<void> => {
      const dir = window.getByRole('treeitem', { name: directory });
      if ((await dir.getAttribute('aria-expanded')) !== 'true') {
        await dir.click();
      }
      await window.getByRole('treeitem', { name: file }).click();
    };

    const noErrors = (step: string): void => {
      if (pageErrors.length > 0) {
        throw new Error(`${step}: ${pageErrors.join(' | ')}`);
      }
    };

    while ((await window.getByRole('button', { name: 'Dismiss notification' }).count()) > 0) {
      await window.getByRole('button', { name: 'Dismiss notification' }).first().click();
    }
    await window.locator('input[type=file]').setInputFiles(join(fixture.projectDir, 'docs', 'sample.docx'));
    await expect(window.getByText('sample.docx')).toBeVisible();
    await screenshot(window, '23-docx-attachment.png');
    await window.getByRole('button', { name: 'Remove attachment 1' }).click();

    await open('docs', 'sample.pdf');
    await expect(window.getByText('Page 1 of 1')).toBeVisible({ timeout: 20_000 });
    await expect(window.locator('canvas')).toBeVisible();
    await screenshot(window, '24-pdf-viewer.png');
    noErrors('pdf');
    await window.getByRole('button', { name: 'Close file viewer' }).click();

    await open('docs', 'sample.docx');
    await expect(window.getByText('Mayacode Document Fixture', { exact: true })).toBeVisible({ timeout: 20_000 });
    await screenshot(window, '25-docx-viewer.png');
    noErrors('docx');
    await window.getByRole('button', { name: 'Close file viewer' }).click();

    await open('docs', 'sample.pptx');
    await expect(window.getByText('Mayacode Slides', { exact: true })).toBeVisible({ timeout: 20_000 });
    await screenshot(window, '26-pptx-viewer.png');
    noErrors('pptx');
    await window.getByRole('button', { name: 'Close file viewer' }).click();

    await open('data', 'sample.xlsx');
    await expect(window.getByRole('cell', { name: 'Revenue', exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('cell', { name: 'February', exact: true })).toBeVisible();
    await expect(window.getByRole('button', { name: 'Notes' })).toBeVisible();
    await window.getByRole('button', { name: 'Notes' }).click();
    await expect(window.getByText('The second sheet proves multi-sheet layout.')).toBeVisible();
    await window.getByRole('button', { name: 'Revenue' }).click();
    await screenshot(window, '27-spreadsheet-viewer.png');
    noErrors('spreadsheet');
    await window.getByRole('button', { name: 'Close file viewer' }).click();

    await open('assets', 'sample.png');
    const viewerImage = window.getByRole('img', { name: 'Project media' });
    const toolbar = window.getByRole('toolbar', { name: 'Image zoom controls' });
    await expect(viewerImage).toBeVisible({ timeout: 20_000 });
    await expect(toolbar).toContainText('100%');
    await expect(window.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await expect(window.getByRole('button', { name: 'Zoom out' })).toBeVisible();
    await expect(window.getByRole('button', { name: 'Reset zoom' })).toBeVisible();
    await screenshot(window, '28-image-viewer.png');

    for (let step = 0; step < 8; step += 1) {
      await window.getByRole('button', { name: 'Zoom in' }).click();
    }
    await expect(toolbar).toContainText('300%');
    await expect(viewerImage).toHaveAttribute('style', /scale\(3\)/);
    const stageBox = await viewerImage.locator('..').boundingBox();
    if (!stageBox) {
      throw new Error('Image viewer stage is not measurable');
    }
    const stageCenter = { x: stageBox.x + stageBox.width / 2, y: stageBox.y + stageBox.height / 2 };
    await window.mouse.move(stageCenter.x, stageCenter.y);
    await window.mouse.down();
    await window.mouse.move(stageCenter.x + 120, stageCenter.y + 80, { steps: 6 });
    await window.mouse.up();
    const pannedStyle = await viewerImage.getAttribute('style');
    const translate = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(pannedStyle ?? '');
    expect(translate).not.toBeNull();
    expect(Number(translate?.[1])).toBeGreaterThan(0);
    expect(Number(translate?.[2])).toBeGreaterThan(0);
    await screenshot(window, '28-image-viewer-zoomed.png');

    await window.getByRole('button', { name: 'Reset zoom' }).click();
    await expect(toolbar).toContainText('100%');
    await expect(viewerImage).toHaveAttribute('style', /translate\(0px, 0px\) scale\(1\)/);
    await window.mouse.move(stageCenter.x, stageCenter.y);
    await window.mouse.wheel(0, -120);
    await expect(toolbar).toContainText('125%');
    await window.getByRole('button', { name: 'Zoom out' }).click();
    await expect(toolbar).toContainText('100%');
    await window.getByRole('button', { name: 'Zoom out' }).click();
    await expect(toolbar).toContainText('75%');
    await window.getByRole('button', { name: 'Reset zoom' }).click();
    await expect(toolbar).toContainText('100%');
    noErrors('image');
    await window.getByRole('button', { name: 'Close file viewer' }).click();

    await open('media', 'sample.wav');
    await expect(window.locator('audio')).toBeVisible({ timeout: 20_000 });
    await screenshot(window, '29-audio-viewer.png');
    noErrors('audio');
    await window.getByRole('button', { name: 'Close file viewer' }).click();

    expect(pageErrors).toEqual([]);
  });
});
