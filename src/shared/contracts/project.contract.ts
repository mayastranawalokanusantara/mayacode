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

export type FilesChangedEvent = {
  projectId: string;
};

export type FileContent = {
  path: string;
  language: string;
  content: string;
  lineCount: number;
  size: number;
};

export type FileAsset = {
  path: string;
  kind: import('../lib/file-kind').ViewerKind;
  mimeType: string;
  size: number;
  data: ArrayBuffer;
};

export type MediaViewerKind = 'image' | 'pdf' | 'docx' | 'pptx' | 'spreadsheet' | 'video' | 'audio';

export type ViewerTarget =
  | { kind: 'text'; file: FileContent }
  | { kind: 'locked'; path: string; viewerKind: import('../lib/file-kind').ViewerKind }
  | {
      kind: MediaViewerKind;
      path: string;
      viewerKind: MediaViewerKind;
      mimeType: string;
      size: number;
      data: ArrayBuffer;
    };
