import { tool } from '@openai/agents';
import { z } from 'zod';
import {
  listProjectDirectory,
  readExistingText,
  readProjectFile,
  searchProjectText,
  writeProjectFile,
} from '../projects/file.service';
import { buildUnifiedDiff } from '../projects/diff.service';
import { wrapDiff } from '@shared/constants/diff';
import { readSkill, type AgenticwayBundle } from './agenticway-loader';
import type { ApprovalBridge } from './approval-bridge';

const MAX_TOOL_CHARS = 40_000;
const MAX_READ_LINES = 400;

function cap(text: string): string {
  return text.length > MAX_TOOL_CHARS ? `${text.slice(0, MAX_TOOL_CHARS)}\n[output truncated]` : text;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Tool execution failed';
}

export type ToolContext = {
  projectRoot: string;
  projectLabel: string;
  runId: string;
  approvals: ApprovalBridge;
  bundle: AgenticwayBundle;
};

export function buildAgentTools(context: ToolContext): ReturnType<typeof tool>[] {
  const listDirectory = tool({
    name: 'list_directory',
    description: 'List files and folders inside the project. Paths are relative to the project root.',
    parameters: z.object({
      path: z.string().max(400).optional().describe('Relative directory path. Defaults to the project root.'),
    }),
    execute: async ({ path }) => {
      try {
        const nodes = await listProjectDirectory(context.projectRoot, path ?? '');
        return cap(
          nodes
            .map((node) => `${node.type === 'directory' ? 'dir ' : 'file'} ${node.path}${node.size ? ` (${node.size} bytes)` : ''}`)
            .join('\n') || 'Directory is empty.',
        );
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  const readFile = tool({
    name: 'read_file',
    description: 'Read a UTF-8 text file inside the project with numbered lines. Maximum 400 lines per call.',
    parameters: z.object({
      path: z.string().min(1).max(400),
      startLine: z.number().int().min(1).optional(),
      endLine: z.number().int().min(1).optional(),
    }),
    execute: async ({ path, startLine, endLine }) => {
      try {
        const file = await readProjectFile(context.projectRoot, path);
        const lines = file.content.split('\n');
        const start = Math.max((startLine ?? 1) - 1, 0);
        const requestedEnd = endLine ?? start + MAX_READ_LINES;
        const end = Math.min(Math.max(requestedEnd, start + 1), start + MAX_READ_LINES, lines.length);
        const slice = lines.slice(start, end);
        const numbered = slice.map((line, index) => `${String(start + index + 1).padStart(6, ' ')}  ${line}`);
        const header = `File: ${file.path} (${file.lineCount} lines, ${file.language})`;
        const footer = end < lines.length ? `\n[showing lines ${start + 1}-${end} of ${lines.length}]` : '';
        return cap(`${header}\n${numbered.join('\n')}${footer}`);
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  const searchText = tool({
    name: 'search_text',
    description: 'Case insensitive literal text search across text files in the project.',
    parameters: z.object({
      query: z.string().min(2).max(200),
      path: z.string().max(400).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
    }),
    execute: async ({ query, path, maxResults }) => {
      try {
        const results = await searchProjectText(context.projectRoot, query, path ?? '', maxResults ?? 40);
        if (results.length === 0) {
          return 'No matches found.';
        }
        return cap(results.map((result) => `${result.path}:${result.line}: ${result.preview}`).join('\n'));
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  const writeFile = tool({
    name: 'write_file',
    description:
      'Write a UTF-8 file inside the project. The user must approve each write. Prefer minimal, focused files.',
    parameters: z.object({
      path: z.string().min(1).max(400),
      content: z.string().max(400_000),
    }),
    execute: async ({ path, content }) => {
      try {
        const previous = await readExistingText(context.projectRoot, path);
        const diff = buildUnifiedDiff(previous ?? '', content, path);
        const approved = await context.approvals.request(context.runId, path, content, diff);
        if (!approved) {
          return 'The user denied this write request.';
        }
        const result = await writeProjectFile(context.projectRoot, path, content);
        return `Wrote ${result.bytes} bytes to ${result.path}\n\n${wrapDiff(diff)}`;
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  const loadSkill = tool({
    name: 'load_skill',
    description: 'Load the full instructions of an installed Mayaagenticway skill by name.',
    parameters: z.object({
      name: z.string().min(1).max(120),
    }),
    execute: async ({ name }) => {
      if (!context.bundle.installed) {
        return 'Mayaagenticway is not installed.';
      }
      try {
        return cap(await readSkill(context.bundle, name));
      } catch (error) {
        return `Error: ${errorText(error)}`;
      }
    },
  });

  return [listDirectory, readFile, searchText, writeFile, loadSkill];
}
