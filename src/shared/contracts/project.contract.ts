export type Project = {
  id: string;
  name: string;
  path: string;
  createdAt: string;
  lastOpenedAt: string;
};

export type FileNodeType = 'file' | 'directory';

export type FileNode = {
  name: string;
  path: string;
  type: FileNodeType;
  size?: number;
  hasChildren?: boolean;
};

export type FileContent = {
  path: string;
  language: string;
  content: string;
  lineCount: number;
  size: number;
};
