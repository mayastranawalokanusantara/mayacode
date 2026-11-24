import { File, FileCode2, FileImage, FileJson, FileText } from 'lucide-react';

const CODE_EXTENSIONS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'py',
  'go',
  'rs',
  'java',
  'kt',
  'swift',
  'c',
  'h',
  'cpp',
  'hpp',
  'cs',
  'php',
  'rb',
  'lua',
  'sh',
  'bash',
  'css',
  'scss',
  'html',
  'htm',
  'xml',
  'sql',
]);

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico']);
const TEXT_EXTENSIONS = new Set(['md', 'mdx', 'txt']);

export function FileIcon({ name, className }: { name: string; className?: string }): React.JSX.Element {
  const extension = name.includes('.') ? (name.split('.').pop() ?? '').toLowerCase() : '';
  const size = 13;
  if (extension === 'json') {
    return <FileJson size={size} className={className} />;
  }
  if (IMAGE_EXTENSIONS.has(extension)) {
    return <FileImage size={size} className={className} />;
  }
  if (TEXT_EXTENSIONS.has(extension)) {
    return <FileText size={size} className={className} />;
  }
  if (CODE_EXTENSIONS.has(extension)) {
    return <FileCode2 size={size} className={className} />;
  }
  return <File size={size} className={className} />;
}
