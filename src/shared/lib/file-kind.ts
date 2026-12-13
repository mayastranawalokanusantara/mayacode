export type ViewerKind = 'text' | 'image' | 'pdf' | 'docx' | 'pptx' | 'spreadsheet' | 'video' | 'audio' | 'unsupported';

export type AttachmentKind = Exclude<ViewerKind, 'unsupported'>;

export const WORKSPACE_SKILL_SLUG = 'document-media-workspace';
export const WORKSPACE_SKILL_NAME = 'Document and Media Workspace';
export const WORKSPACE_DEFAULT_PRICE_IDR = 99000;
export const WORKSPACE_DEFAULT_TRIAL_DAYS = 7;

export const MAX_ATTACHMENTS = 8;
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
export const MAX_IMAGE_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const MAX_TOTAL_ATTACHMENT_BYTES = 100 * 1024 * 1024;
export const MAX_ASSET_BYTES = 100 * 1024 * 1024;

const TEXT_EXTENSIONS = new Set([
  '.txt', '.md', '.mdx', '.markdown', '.json', '.jsonc', '.yaml', '.yml', '.toml', '.ini', '.env',
  '.csv', '.tsv', '.log', '.xml', '.html', '.htm', '.css', '.scss', '.sass', '.less', '.js', '.jsx',
  '.mjs', '.cjs', '.ts', '.tsx', '.vue', '.svelte', '.py', '.rb', '.php', '.go', '.rs', '.java', '.kt',
  '.kts', '.swift', '.c', '.h', '.cc', '.cpp', '.hpp', '.cs', '.m', '.mm', '.lua', '.sh', '.bash',
  '.zsh', '.fish', '.ps1', '.sql', '.graphql', '.gql', '.proto', '.dockerfile', '.editorconfig',
]);

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.bmp', '.ico']);
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogv']);
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.opus']);
const SPREADSHEET_EXTENSIONS = new Set(['.xlsx', '.xls', '.csv', '.tsv']);

function extensionOf(filePath: string): string {
  const base = filePath.split(/[\\/]/).pop() ?? filePath;
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot).toLowerCase() : '';
}

export function viewerKindForPath(filePath: string): ViewerKind {
  const extension = extensionOf(filePath);
  if (extension === '.pdf') return 'pdf';
  if (extension === '.docx') return 'docx';
  if (extension === '.pptx') return 'pptx';
  if (SPREADSHEET_EXTENSIONS.has(extension)) return 'spreadsheet';
  if (IMAGE_EXTENSIONS.has(extension)) return 'image';
  if (VIDEO_EXTENSIONS.has(extension)) return 'video';
  if (AUDIO_EXTENSIONS.has(extension)) return 'audio';
  if (TEXT_EXTENSIONS.has(extension)) return 'text';
  return 'text';
}

export function isPaidViewerKind(kind: ViewerKind): boolean {
  return kind !== 'text' && kind !== 'unsupported';
}

export function isMarkdownPath(filePath: string): boolean {
  const extension = extensionOf(filePath);
  return extension === '.md' || extension === '.markdown' || extension === '.mdx';
}

export function attachmentKindFor(name: string, mimeType: string): AttachmentKind {
  if (mimeType.startsWith('image/')) return 'image';
  return viewerKindForPath(name) as AttachmentKind;
}

export function isImageAttachment(name: string, mimeType: string): boolean {
  return mimeType.startsWith('image/') || viewerKindForPath(name) === 'image';
}
