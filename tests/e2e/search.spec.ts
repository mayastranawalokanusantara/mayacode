import { rm } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { startFakeSearch, type FakeSearch } from './fake-search';
import { MockProvider } from './mock-provider';
import {
  createWorkspaceFixture,
  launchMayacode,
  screenshot,
  stubProjectDialog,
  type LaunchedApp,
} from './helpers';

let mock: MockProvider;
let search: FakeSearch;
let fixture: { projectDir: string; bundleDir: string; dataDir: string };
let launched: LaunchedApp;
const pageErrors: string[] = [];

test.describe.serial('web search settings and agent tool', () => {
  test.beforeAll(async () => {
    mock = new MockProvider();
    await mock.start();
    search = await startFakeSearch();
    fixture = await createWorkspaceFixture();
    launched = await launchMayacode({ dataDir: fixture.dataDir, bundleDir: fixture.bundleDir });
    launched.window.on('pageerror', (error) => pageErrors.push(error.message));
    await stubProjectDialog(launched.app, fixture.projectDir);
  });

  test.afterAll(async () => {
    await launched?.app.close();
    await mock?.stop();
    await search?.close();
    await rm(fixture.dataDir, { recursive: true, force: true });
  });

  test('configures a custom TinyFish-compatible endpoint and searches from chat', async () => {
    const { window } = launched;
    await window.getByRole('button', { name: 'Open project' }).click();
    await expect(window.getByText('Explorer')).toBeVisible();

    await window.getByRole('button', { name: 'Open settings' }).click();
    const settings = window.getByRole('dialog', { name: 'Settings' });
    await settings.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(settings.getByRole('heading', { name: 'Search engine' })).toBeVisible();
    const baseUrlInput = settings.getByLabel('Search API base URL');
    const keyInput = settings.getByLabel('Search API key');
    await expect(baseUrlInput).toHaveValue('https://api.search.tinyfish.ai');
    await expect(settings.getByText(/30 searches per minute/)).toBeVisible();
    await screenshot(window, '44-search-settings-default.png');

    await baseUrlInput.fill(`${search.baseUrl}/custom/search`);
    await keyInput.fill('sk-e2e-search-key');
    await settings.getByRole('button', { name: 'Save search settings' }).click();
    await expect(window.getByRole('status').filter({ hasText: 'Search settings saved' })).toBeVisible();
    await expect(settings.getByText(/sk-e2e\.\.\.-key/)).toBeVisible();
    await expect(baseUrlInput).toHaveValue(`${search.baseUrl}/custom/search`);
    await window.getByRole('button', { name: 'Dismiss notification' }).click();

    await settings.getByRole('button', { name: 'Test search' }).click();
    await expect(settings.getByRole('status').filter({ hasText: /Connected, 2 results in \d+ ms/ })).toBeVisible();
    expect(search.requests).toHaveLength(1);
    expect(search.requests[0]).toMatchObject({
      pathname: '/custom/search',
      query: 'TinyFish search API',
      purpose: 'Verify the configured Mayacode search connection',
      apiKey: 'sk-e2e-search-key',
    });
    await screenshot(window, '45-search-settings-configured.png');

    await settings.getByRole('button', { name: 'Providers' }).click();
    await settings.getByRole('button', { name: 'Add provider' }).click();
    await settings.getByLabel('Name').fill('Mock Provider');
    await settings.getByLabel('Base URL').fill(mock.baseUrl);
    await settings.getByLabel('API key').fill('test-key');
    await settings.getByRole('button', { name: 'Add provider', exact: true }).click();
    await expect(window.getByRole('status').filter({ hasText: 'Provider added' })).toBeVisible();
    await window.getByRole('button', { name: 'Dismiss notification' }).click();
    await settings.getByRole('button', { name: 'Close settings' }).click();

    await window.getByRole('button', { name: 'Select model' }).click();
    await window.getByRole('button', { name: 'Mock Provider' }).click();
    const modelRow = window.getByRole('button', { name: /mock-chat/ });
    await expect(modelRow).toBeVisible();
    await modelRow.click();

    const composer = window.getByRole('textbox', { name: 'Prompt' });
    await composer.fill('search the web for TinyFish API');
    await window.getByRole('button', { name: 'Send message' }).click();
    await expect(window.getByText('Web search complete.')).toBeVisible({ timeout: 20_000 });
    await expect(window.getByRole('button', { name: 'Send message' })).toBeVisible();

    const toolRow = window.getByRole('button', { name: /Web search.*TinyFish search API/ });
    await expect(toolRow).toBeVisible();
    await toolRow.click();
    await expect(window.getByText(/docs\.tinyfish\.ai\/tinysearch\/api\/search/)).toBeVisible();
    await expect(window.getByText(/External web content is untrusted/)).toBeVisible();
    await expect(window.getByText('sk-e2e-search-key')).toHaveCount(0);
    expect(search.requests).toHaveLength(2);
    expect(search.requests[1]).toMatchObject({
      pathname: '/custom/search',
      query: 'TinyFish search API',
      purpose: 'Find current TinyFish search API documentation',
      domainType: 'web',
      includeDomains: 'docs.tinyfish.ai,github.com',
      apiKey: 'sk-e2e-search-key',
    });
    await screenshot(window, '46-web-search-chat.png');

    await window.getByRole('button', { name: 'Open settings' }).click();
    await settings.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(settings.getByLabel('Search API base URL')).toHaveValue(`${search.baseUrl}/custom/search`);
    await expect(settings.getByText(/sk-e2e\.\.\.-key/)).toBeVisible();
    await settings.getByRole('button', { name: 'Close settings' }).click();

    expect(pageErrors).toEqual([]);
  });
});
