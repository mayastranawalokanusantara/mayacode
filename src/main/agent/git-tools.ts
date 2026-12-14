import { relative } from 'node:path';
import { tool } from '@openai/agents';
import { z } from 'zod';
import { gitCommit, gitDiff, gitLog, gitStatus } from '../projects/git.service';
import { resolveReadPath } from '../projects/path-guard';
import type { ApprovalBridge } from './approval-bridge';
import { planRequired } from './plan-guard';

const MAX_TOOL_CHARS = 100_000;

function cap(text: string): string {
  return text.length > MAX_TOOL_CHARS ? `${text.slice(0, MAX_TOOL_CHARS)}\n[output truncated]` : text;
}

export type GitToolContext = {
  projectRoot: string;
  runId: string;
  approvals: ApprovalBridge;
  hasPlan: () => boolean;
};

export function buildGitTools(context: GitToolContext): ReturnType<typeof tool>[] {
  const status = tool({
    name: 'git_status',
    description: 'Show git branch and working tree status.',
    parameters: z.object({}),
    execute: async () => cap(await gitStatus(context.projectRoot)),
  });

  const diff = tool({
    name: 'git_diff',
    description: 'Show git diff stat and patch for unstaged or staged changes, optionally limited to one path.',
    parameters: z.object({
      staged: z.boolean().optional(),
      path: z.string().max(400).optional(),
    }),
    execute: async ({ staged, path }) => {
      let relativePath: string | undefined;
      if (path) {
        try {
          const resolved = await resolveReadPath(context.projectRoot, path);
          relativePath = relative(context.projectRoot, resolved);
        } catch (error) {
          return `Error: ${error instanceof Error ? error.message : 'Invalid path'}`;
        }
      }
      return cap(await gitDiff(context.projectRoot, { staged: staged ?? false, ...(relativePath ? { path: relativePath } : {}) }));
    },
  });

  const log = tool({
    name: 'git_log',
    description: 'Show recent commits as one line each.',
    parameters: z.object({ limit: z.number().int().min(1).max(50).optional() }),
    execute: async ({ limit }) => cap(await gitLog(context.projectRoot, limit ?? 20)),
  });

  const commit = tool({
    name: 'git_commit',
    description:
      'Stage the project or selected files and create a git commit. Requires approval showing the exact command. Never pushes.',
    parameters: z.object({
      message: z.string().min(1).max(200),
      files: z.array(z.string().max(400)).max(50).optional(),
    }),
    execute: async ({ message, files }) => {
      const guard = planRequired(context.hasPlan(), 'git_commit');
      if (guard) {
        return guard;
      }
      const cleanMessage = message.trim();
      if (cleanMessage.length === 0) {
        return 'Error: commit message cannot be empty';
      }
      let relativeFiles: string[] = [];
      if (files && files.length > 0) {
        try {
          const resolved = await Promise.all(
            files.map((file) => resolveReadPath(context.projectRoot, file)),
          );
          relativeFiles = resolved.map((file) => relative(context.projectRoot, file));
        } catch (error) {
          return `Error: ${error instanceof Error ? error.message : 'Invalid path'}`;
        }
      }
      const command =
        relativeFiles.length > 0
          ? `git add -- ${relativeFiles.join(' ')} && git commit -m "${cleanMessage}"`
          : `git add -A && git commit -m "${cleanMessage}"`;
      const approved = await context.approvals.requestCommand(context.runId, command, '.', 60);
      if (!approved) {
        return 'The user denied this commit.';
      }
      const result = await gitCommit(context.projectRoot, cleanMessage, relativeFiles);
      return result.ok ? cap(result.output) : `Error: ${result.output}`;
    },
  });

  return [status, diff, log, commit];
}
