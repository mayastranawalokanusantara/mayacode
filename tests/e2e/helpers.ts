import { copyFile, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron, type ElectronApplication, type Page } from '@playwright/test';

export const repoRoot = resolve(__dirname, '../..');
export const screenshotsDir = join(repoRoot, 'docs', 'preview', 'screenshots');

export type LaunchedApp = {
  app: ElectronApplication;
  window: Page;
};

export async function createWorkspaceFixture(): Promise<{ projectDir: string; bundleDir: string; dataDir: string }> {
  const root = await mkdtemp(join(tmpdir(), 'mayacode-e2e-'));
  const projectDir = join(root, 'project');
  const bundleDir = join(root, 'mayaagenticway');
  const dataDir = join(root, 'userdata');

  await mkdir(join(projectDir, 'src'), { recursive: true });
  await writeFile(join(projectDir, 'README.md'), '# Fixture project\n\nA small project for end to end tests.\n');
  await writeFile(join(projectDir, 'src', 'index.ts'), 'export const answer = 42;\nconsole.log(answer);\n');
  await writeFile(join(projectDir, 'package.json'), '{\n  "name": "fixture-project",\n  "version": "0.0.0"\n}\n');
  await writeFile(
    join(projectDir, 'preview.html'),
    '<!doctype html><html><head><title>Preview Fixture</title></head><body><h1>Preview works</h1><p>Local capture.</p><script>console.warn("fixture warning")</script></body></html>\n',
  );
  const fixtures = join(repoRoot, 'tests', 'e2e', 'fixtures');
  await mkdir(join(projectDir, 'docs'), { recursive: true });
  await mkdir(join(projectDir, 'assets'), { recursive: true });
  await mkdir(join(projectDir, 'data'), { recursive: true });
  await mkdir(join(projectDir, 'media'), { recursive: true });
  await copyFile(join(fixtures, 'sample.pdf'), join(projectDir, 'docs', 'sample.pdf'));
  await copyFile(join(fixtures, 'sample.docx'), join(projectDir, 'docs', 'sample.docx'));
  await copyFile(join(fixtures, 'sample.pptx'), join(projectDir, 'docs', 'sample.pptx'));
  await copyFile(join(fixtures, 'sample.xlsx'), join(projectDir, 'data', 'sample.xlsx'));
  await copyFile(join(fixtures, 'sample.csv'), join(projectDir, 'data', 'sample.csv'));
  await copyFile(join(fixtures, 'sample.png'), join(projectDir, 'assets', 'sample.png'));
  await copyFile(join(fixtures, 'sample.wav'), join(projectDir, 'media', 'sample.wav'));
  await writeFile(
    join(projectDir, 'docs', 'guide.md'),
    [
      '# Markdown Guide',
      '',
      'This file proves the editor result view.',
      '',
      '| Step | State |',
      '| --- | --- |',
      '| Parse | done |',
      '| Render | done |',
      '',
      '```text',
      'project',
      '├── src',
      '└── README.md',
      '```',
      '',
      '- first item',
      '- second item',
      '',
    ].join('\n'),
  );

  await mkdir(join(bundleDir, 'skills', 'mock-skill'), { recursive: true });
  await writeFile(join(bundleDir, 'AGENTS.md'), '# Test rules\n\nBe precise and verify before claiming success.\n');
  await writeFile(
    join(bundleDir, 'skills', 'mock-skill', 'SKILL.md'),
    '---\nname: mock-skill\ndescription: A mock skill used by the end to end suite.\n---\n\n# Mock skill\n\nUse this skill in tests.\n',
  );

  return { projectDir, bundleDir, dataDir };
}

export async function launchMayacode(input: {
  dataDir: string;
  bundleDir: string;
  platformUrl?: string;
  allowPrivateDownloads?: boolean;
}): Promise<LaunchedApp> {
  const app = await _electron.launch({
    args: ['.'],
    cwd: repoRoot,
    timeout: 30_000,
    env: {
      ...process.env,
      DISPLAY: process.env['DISPLAY'] ?? ':0',
      XDG_DATA_HOME: join(input.dataDir, 'data'),
      XDG_CONFIG_HOME: join(input.dataDir, 'config'),
      XDG_STATE_HOME: join(input.dataDir, 'state'),
      MAYACODE_AGENTICWAY_HOME: input.bundleDir,
      MAYACODE_DOWNLOAD_HOME: join(input.dataDir, 'downloads'),
      ...(input.platformUrl ? { MAYACODE_PLATFORM_URL: input.platformUrl } : {}),
      ...(input.allowPrivateDownloads ? { MAYACODE_ALLOW_PRIVATE_DOWNLOADS: '1' } : {}),
    },
  });
  const window = await app.firstWindow();
  await window.waitForLoadState('domcontentloaded');
  return { app, window };
}

export async function stubProjectDialog(app: ElectronApplication, projectDir: string): Promise<void> {
  await app.evaluate(({ dialog }, directory) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [directory] });
  }, projectDir);
}

export async function screenshot(window: Page, name: string): Promise<void> {
  await mkdir(screenshotsDir, { recursive: true });
  await window.waitForTimeout(250);
  await window.screenshot({ path: join(screenshotsDir, name), scale: 'css' });
}
