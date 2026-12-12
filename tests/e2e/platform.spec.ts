import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { createWorkspaceFixture, launchMayacode, screenshot, type LaunchedApp } from './helpers';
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
    await expect(window.getByText('Sign in to unlock premium skills')).toBeVisible();
    await screenshot(window, '19-platform-skills-signed-out.png');

    await window.getByRole('button', { name: 'Continue with Google' }).click();
    await expect(window.getByText('Signed in as E2E Buyer')).toBeVisible({ timeout: 20_000 });
    await expect(window.getByText('E2E Premium')).toBeVisible();
    await screenshot(window, '20-platform-skills-signed-in.png');

    await window.getByRole('button', { name: 'Install' }).click();
    await expect(window.getByRole('button', { name: 'Uninstall' })).toBeVisible({ timeout: 20_000 });
    await screenshot(window, '21-platform-skills-installed.png');

    const installedPath = join(fixture.dataDir, 'data', 'mayacode', 'premium-skills', 'skl_e2e_premium', 'SKILL.md');
    expect(await readFile(installedPath, 'utf8')).toContain('E2E Premium');
    expect(fake.installs).toHaveLength(1);

    fake.setAccess('none');
    await window.getByRole('button', { name: 'Sync' }).click();
    await expect(window.getByRole('button', { name: 'Try 7 days' })).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('button', { name: 'Uninstall' })).toHaveCount(0);
    await screenshot(window, '22-platform-skills-revoked.png');
    await expect(readFile(installedPath, 'utf8')).rejects.toThrow();

    expect(pageErrors).toEqual([]);
  });
});
