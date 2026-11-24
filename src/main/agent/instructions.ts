import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AgenticwayBundle } from './agenticway-loader';

const MAX_INSTRUCTIONS = 60_000;
const MAX_RULES = 40_000;
const MAX_PROJECT_RULES = 12_000;

export type InstructionContext = {
  projectName: string;
  projectPath: string;
  activeFilePath: string | null;
};

function truncate(text: string, limit: number, label: string): string {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit)}\n\n[${label} truncated at ${limit} characters]`;
}

async function readProjectRules(projectPath: string): Promise<string> {
  try {
    const source = await readFile(join(projectPath, 'AGENTS.md'), 'utf8');
    return truncate(source, MAX_PROJECT_RULES, 'Project AGENTS.md');
  } catch {
    return '';
  }
}

function skillIndex(bundle: AgenticwayBundle): string {
  if (bundle.skills.length === 0) {
    return '';
  }
  return bundle.skills.map((skill) => `- ${skill.name}: ${skill.description}`).join('\n');
}

export async function buildInstructions(
  context: InstructionContext,
  bundle: AgenticwayBundle,
): Promise<string> {
  const projectRules = await readProjectRules(context.projectPath);
  const sections: string[] = [];

  sections.push(
    [
      'You are Mayacode, a precise local coding harness for a single opened project.',
      'Use the provided tools to inspect the real workspace before making claims about code.',
      'Prefer small, verifiable changes. Never invent file paths, symbols, or command output.',
      'Answer in the language the user writes in unless they ask otherwise.',
      'Keep responses focused. Use Markdown with fenced code blocks and relative paths.',
    ].join('\n'),
  );

  sections.push(
    [
      '## Workspace',
      `Project: ${context.projectName}`,
      `Root: ${context.projectPath}`,
      context.activeFilePath ? `File open in viewer: ${context.activeFilePath}` : 'No file is open in the viewer.',
    ].join('\n'),
  );

  if (bundle.installed && bundle.rules.trim().length > 0) {
    sections.push(`## Mayaagenticway global rules\n${truncate(bundle.rules, MAX_RULES, 'Global rules')}`);
  } else {
    sections.push(
      '## Mayaagenticway global rules\nNo Mayaagenticway bundle is installed. Continue with the built in behavior and mention the missing bundle only when the user asks about rules.',
    );
  }

  if (projectRules.trim().length > 0) {
    sections.push(`## Project rules\n${projectRules}`);
  }

  const index = skillIndex(bundle);
  if (index.length > 0) {
    sections.push(
      [
        '## Available skills',
        'Call `load_skill` with a skill name when its full instructions are relevant.',
        index,
      ].join('\n'),
    );
  }

  sections.push(
    [
      '## Tools and safety',
      '- `list_directory`, `read_file`, and `search_text` are read only.',
      '- `write_file` requires explicit user approval and is limited to the project root.',
      '- Never attempt to read or write outside the project root, the .git directory, or binary files.',
      '- Cite paths relative to the project root.',
    ].join('\n'),
  );

  return truncate(sections.join('\n\n'), MAX_INSTRUCTIONS, 'Instructions');
}
