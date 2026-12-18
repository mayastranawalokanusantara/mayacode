import { relative } from 'node:path';
import { tool } from '@openai/agents';
import { z } from 'zod';
import { resolveWritePath } from '../projects/path-guard';
import {
  copyDownloadToProject,
  deleteDownload,
  downloadFile,
  getDownloadRecord,
  listDownloadRecords,
  readDownloadText,
} from '../downloads/service';
import type { ApprovalBridge } from './approval-bridge';
import { planRequired } from './plan-guard';

const MAX_TOOL_CHARS = 100_000;

function cap(text: string): string {
  return text.length > MAX_TOOL_CHARS ? `${text.slice(0, MAX_TOOL_CHARS)}\n[output truncated]` : text;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Download tool failed';
}

export type DownloadToolContext = {
  projectRoot: string;
  downloadRoot: string;
  runId: string;
  allowPrivateHosts: boolean;
  approvals: ApprovalBridge;
  approvalPreferences: () => { fileChanges: boolean; commands: boolean };
  hasPlan: () => boolean;
  emitFilesChanged?: () => void;
};

export function buildDownloadTools(context: DownloadToolContext): ReturnType<typeof tool>[] {
  const downloadUrl = tool({
    name: 'download_url',
    description:
      'Download a public HTTP(S) file from the internet, such as a free-to-use image, research paper, journal, document, or dataset, into Mayacode temporary download storage. Files are always saved in tmp first and never written directly into the project. Use save_download to copy the file into the project with approval, read_download to read text files, or delete_download to remove temporary files when done.',
    parameters: z.object({
      url: z.string().min(1).max(2000).describe('Public HTTP or HTTPS URL to download.'),
      filename: z
        .string()
        .max(120)
        .optional()
        .describe('Optional preferred filename. The server filename or URL name is used when omitted.'),
    }),
    execute: async ({ url, filename }, _toolContext, details) => {
      try {
        const record = await downloadFile({
          root: context.downloadRoot,
          url,
          ...(filename ? { filename } : {}),
          allowPrivateHosts: context.allowPrivateHosts,
          ...(details?.signal ? { signal: details.signal } : {}),
        });
        return [
          `Downloaded ${record.name} (${record.size} bytes, ${record.contentType}) to temporary storage.`,
          `Download ID: ${record.id}`,
          `Source URL: ${record.finalUrl}`,
          'The file is in tmp only, not in the project.',
          'Use save_download with this id and a relative project path to copy it into the project, read_download for text references, or delete_download when temporary use is finished.',
        ].join('\n');
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  const listDownloads = tool({
    name: 'list_downloads',
    description:
      'List files currently in Mayacode temporary download storage with their download IDs, names, sizes, content types, and source URLs.',
    parameters: z.object({}),
    execute: async () => {
      try {
        const records = await listDownloadRecords(context.downloadRoot);
        if (records.length === 0) {
          return 'No downloaded files in temporary storage.';
        }
        return records
          .map(
            (record) =>
              `- ${record.id} ${record.name} (${record.size} bytes, ${record.contentType}) from ${record.sourceUrl}`,
          )
          .join('\n');
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  const readDownload = tool({
    name: 'read_download',
    description:
      'Read a downloaded UTF-8 text file from temporary storage without moving it into the project. Supports text, Markdown, HTML, JSON, CSV, XML, YAML, and SVG. Binary files such as PDFs, images, and archives cannot be read as text. Use delete_download after using a temporary reference.',
    parameters: z.object({
      id: z.string().min(1).max(100).describe('Download ID returned by download_url or list_downloads.'),
    }),
    execute: async ({ id }) => {
      try {
        const { record, text, truncated } = await readDownloadText(context.downloadRoot, id);
        const footer = truncated ? '\n[output truncated]' : '';
        return cap(
          [
            `Downloaded file: ${record.name} (${record.contentType}, ${record.size} bytes)`,
            `Source URL: ${record.sourceUrl}`,
            '',
            text,
          ].join('\n') + footer,
        );
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  const saveDownload = tool({
    name: 'save_download',
    description:
      'Copy a downloaded file from temporary storage into the project at a relative path. Use this for images, papers, journals, references, or assets that belong in the project. Requires a plan and explicit user approval unless Always Allow is enabled. The temporary copy is removed after a successful copy.',
    parameters: z.object({
      id: z.string().min(1).max(100).describe('Download ID returned by download_url or list_downloads.'),
      path: z.string().min(1).max(400).describe('Relative destination path inside the project, for example assets/photo.jpg or references/paper.pdf.'),
    }),
    execute: async ({ id, path }) => {
      const guard = planRequired(context.hasPlan(), 'save_download');
      if (guard) {
        return guard;
      }
      try {
        const record = await getDownloadRecord(context.downloadRoot, id);
        const resolvedTarget = await resolveWritePath(context.projectRoot, path);
        const relativeTarget = relative(context.projectRoot, resolvedTarget).split('\\').join('/');
        const approved =
          context.approvalPreferences().fileChanges ||
          (await context.approvals.requestFileCopy(context.runId, relativeTarget, record.name, record.size));
        if (!approved) {
          return 'The user denied this file copy.';
        }
        const copied = await copyDownloadToProject(context.downloadRoot, context.projectRoot, id, relativeTarget);
        await deleteDownload(context.downloadRoot, id).catch(() => undefined);
        context.emitFilesChanged?.();
        return `Copied ${copied.record.name} to ${copied.path} (${copied.bytes} bytes). Temporary download removed.`;
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  const deleteTempDownload = tool({
    name: 'delete_download',
    description:
      'Delete a downloaded file from temporary storage when it was only a temporary reference or is no longer needed. Always clean up temporary downloads when finished.',
    parameters: z.object({
      id: z.string().min(1).max(100).describe('Download ID returned by download_url or list_downloads.'),
    }),
    execute: async ({ id }) => {
      try {
        const record = await deleteDownload(context.downloadRoot, id);
        return `Removed temporary download ${record.name}.`;
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  return [downloadUrl, listDownloads, readDownload, saveDownload, deleteTempDownload];
}
