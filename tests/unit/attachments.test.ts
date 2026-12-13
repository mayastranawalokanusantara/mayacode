import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  attachmentBytes,
  attachmentFilePath,
  copyAttachmentToProject,
  safeAttachmentName,
  stageAttachment,
} from '@main/attachments/service';
import { assetMimeType, readProjectAsset } from '@main/projects/file.service';
import { buildInstructions } from '@main/agent/instructions';
import { isMarkdownPath, isPaidViewerKind, viewerKindForPath } from '@shared/lib/file-kind';
import type { AgenticwayBundle } from '@main/agent/agenticway-loader';

const roots: string[] = [];

async function tempRoot(prefix: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), prefix));
  roots.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('viewer routing', () => {
  it('keeps code and text free while routing documents and media to paid viewers', () => {
    expect(viewerKindForPath('src/main.ts')).toBe('text');
    expect(viewerKindForPath('README.md')).toBe('text');
    expect(viewerKindForPath('assets/logo.svg')).toBe('text');
    expect(viewerKindForPath('docs/report.pdf')).toBe('pdf');
    expect(viewerKindForPath('docs/report.docx')).toBe('docx');
    expect(viewerKindForPath('docs/deck.pptx')).toBe('pptx');
    expect(viewerKindForPath('data/table.xlsx')).toBe('spreadsheet');
    expect(viewerKindForPath('data/table.csv')).toBe('spreadsheet');
    expect(viewerKindForPath('assets/photo.png')).toBe('image');
    expect(viewerKindForPath('media/demo.mp4')).toBe('video');
    expect(viewerKindForPath('media/voice.wav')).toBe('audio');
    expect(isPaidViewerKind('text')).toBe(false);
    expect(isPaidViewerKind('image')).toBe(true);
    expect(isPaidViewerKind('pdf')).toBe(true);
    expect(isMarkdownPath('README.md')).toBe(true);
    expect(isMarkdownPath('docs/guide.markdown')).toBe(true);
    expect(isMarkdownPath('docs/guide.mdx')).toBe(true);
    expect(isMarkdownPath('docs/guide.txt')).toBe(false);
  });
});

describe('attachment staging', () => {
  it('sanitizes names and rejects traversal', () => {
    expect(safeAttachmentName('../../secrets.txt')).toBe('secrets.txt');
    expect(safeAttachmentName('report final (1).docx')).toBe('report_final__1_.docx');
    expect(() => attachmentFilePath('/tmp/root', { id: 'not-a-uuid', name: 'a.txt' })).toThrow();
  });

  it('stages bytes with metadata and readable content', async () => {
    const root = await tempRoot('mayacode-attachments-');
    const attachment = await stageAttachment({
      root,
      name: 'notes.txt',
      mimeType: 'text/plain',
      bytes: new TextEncoder().encode('hello attachment'),
    });
    expect(attachment.name).toBe('notes.txt');
    expect(attachment.kind).toBe('text');
    expect(attachment.size).toBe(16);
    expect(await attachmentBytes(root, attachment)).toEqual(Buffer.from('hello attachment'));
    expect(await readFile(join(root, attachment.id, 'notes.txt'), 'utf8')).toBe('hello attachment');
  });

  it('adds a preview data URL for images', async () => {
    const root = await tempRoot('mayacode-attachments-image-');
    const attachment = await stageAttachment({
      root,
      name: 'pixel.png',
      mimeType: 'image/png',
      bytes: new Uint8Array([137, 80, 78, 71]),
    });
    expect(attachment.kind).toBe('image');
    expect(attachment.dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('copies a staged file into the project through the path guard', async () => {
    const root = await tempRoot('mayacode-attachments-copy-');
    const project = await tempRoot('mayacode-project-copy-');
    const attachment = await stageAttachment({
      root,
      name: 'report.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes: new TextEncoder().encode('document bytes'),
    });
    const copied = await copyAttachmentToProject(root, project, attachment, 'docs/report.docx');
    expect(copied.path).toBe('docs/report.docx');
    expect(copied.bytes).toBe(14);
    expect(await readFile(join(project, 'docs', 'report.docx'), 'utf8')).toBe('document bytes');
    await expect(
      copyAttachmentToProject(root, project, attachment, '../escape.docx'),
    ).rejects.toThrow(/outside/i);
  });

  it('rejects empty and oversized files', async () => {
    const root = await tempRoot('mayacode-attachments-limit-');
    await expect(
      stageAttachment({ root, name: 'empty.txt', mimeType: 'text/plain', bytes: new Uint8Array() }),
    ).rejects.toThrow(/empty/i);
    await expect(
      stageAttachment({
        root,
        name: 'huge.txt',
        mimeType: 'text/plain',
        bytes: new Uint8Array(25 * 1024 * 1024 + 1),
      }),
    ).rejects.toThrow(/25 MB/i);
  });
});

describe('project assets', () => {
  it('reads a binary asset and rejects text through the asset path', async () => {
    const root = await tempRoot('mayacode-assets-');
    await writeFile(join(root, 'photo.png'), new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
    await writeFile(join(root, 'notes.txt'), 'plain text');
    const asset = await readProjectAsset(root, 'photo.png');
    expect(asset.kind).toBe('image');
    expect(asset.mimeType).toBe('image/png');
    expect(asset.size).toBe(8);
    expect(assetMimeType('report.pdf')).toBe('application/pdf');
    await expect(readProjectAsset(root, 'notes.txt')).rejects.toThrow(/text viewer/i);
  });
});

describe('attachment instructions', () => {
  it('lists staged files and points the agent at save_attachment', async () => {
    const root = await tempRoot('mayacode-instructions-');
    await writeFile(join(root, 'AGENTS.md'), '# Project rules\n\nGround every claim.\n');
    const bundle: AgenticwayBundle = {
      installed: true,
      path: root,
      rules: 'Global rules.',
      skills: [],
      premiumSkillCount: 0,
      lockedSkillCount: 0,
    };
    const instructions = await buildInstructions(
      {
        projectName: 'Demo',
        projectPath: root,
        activeFilePath: null,
        attachments: [
          {
            id: '00000000-0000-4000-8000-000000000000',
            name: 'report.docx',
            mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            size: 1024,
            kind: 'docx',
          },
        ],
      },
      bundle,
    );
    expect(instructions).toContain('## Staged attachments');
    expect(instructions).toContain('report.docx');
    expect(instructions).toContain('save_attachment');
    expect(instructions).toContain('list_attachments');
    expect(instructions).toContain('Ground every claim.');
  });
});
