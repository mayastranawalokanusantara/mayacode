import JSZip from 'jszip';

export type PptxParagraph = {
  text: string;
  fontSize: number;
  bold: boolean;
  color: string;
  align: 'left' | 'center' | 'right';
};

export type PptxShape = {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string | null;
  paragraphs: PptxParagraph[];
  image: string | null;
};

export type PptxSlide = {
  index: number;
  background: string;
  shapes: PptxShape[];
};

export type PptxDeck = {
  width: number;
  height: number;
  slides: PptxSlide[];
};

const DEFAULT_WIDTH = 12_192_000;
const DEFAULT_HEIGHT = 6_858_000;
const SLIDE_WIDTH_PX = 960;
const MAX_SLIDES = 200;

const THEME_COLORS: Record<string, string> = {
  bg1: '#ffffff',
  tx1: '#111111',
  bg2: '#f4f4f5',
  tx2: '#3f3f46',
  accent1: '#4472c4',
  accent2: '#ed7d31',
  accent3: '#a5a5a5',
  accent4: '#ffc000',
  accent5: '#5b9bd5',
  accent6: '#70ad47',
  hlink: '#0563c1',
};

function first(parent: Element | Document, local: string): Element | null {
  return parent.getElementsByTagNameNS('*', local)[0] ?? null;
}

function all(parent: Element | Document, local: string): Element[] {
  return Array.from(parent.getElementsByTagNameNS('*', local));
}

function numberAttr(element: Element | null, name: string, fallback = 0): number {
  const value = Number(element?.getAttribute(name));
  return Number.isFinite(value) ? value : fallback;
}

function colorFromFill(element: Element | null, fallback: string): string {
  if (!element) {
    return fallback;
  }
  const srgb = first(element, 'srgbClr');
  if (srgb?.getAttribute('val')) {
    return `#${srgb.getAttribute('val')}`;
  }
  const scheme = first(element, 'schemeClr');
  const name = scheme?.getAttribute('val');
  return name ? (THEME_COLORS[name] ?? fallback) : fallback;
}

function paragraphOf(paragraph: Element, slideWidthEmu: number): PptxParagraph {
  const runProperties = first(paragraph, 'rPr');
  const text = all(paragraph, 't')
    .map((node) => node.textContent ?? '')
    .join('');
  const points = numberAttr(runProperties, 'sz', 1800) / 100;
  const fontSize = Math.max(8, Math.min(64, (points * 12700 * SLIDE_WIDTH_PX) / slideWidthEmu));
  const align = first(paragraph, 'pPr')?.getAttribute('algn');
  return {
    text,
    fontSize,
    bold: runProperties?.getAttribute('b') === '1',
    color: colorFromFill(first(runProperties ?? paragraph, 'solidFill'), '#111111'),
    align: align === 'ctr' ? 'center' : align === 'r' ? 'right' : 'left',
  };
}

function shapeOf(shape: Element, slideWidthEmu: number, image: string | null): PptxShape | null {
  const transform = first(shape, 'xfrm');
  const offset = transform ? first(transform, 'off') : null;
  const extent = transform ? first(transform, 'ext') : null;
  if (!offset || !extent) {
    return null;
  }
  const textBody = first(shape, 'txBody');
  const paragraphs = textBody
    ? all(textBody, 'p').map((paragraph) => paragraphOf(paragraph, slideWidthEmu))
    : [];
  if (paragraphs.length === 0 && !image) {
    return null;
  }
  const solidFill = first(shape, 'solidFill');
  return {
    x: numberAttr(offset, 'x'),
    y: numberAttr(offset, 'y'),
    width: numberAttr(extent, 'cx'),
    height: numberAttr(extent, 'cy'),
    fill: solidFill ? colorFromFill(solidFill, '#ffffff') : null,
    paragraphs,
    image,
  };
}

function resolvePath(base: string, target: string): string {
  const parts = `${base}/${target}`.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === '' || part === '.') {
      continue;
    }
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

function imageMime(path: string): string {
  const extension = path.slice(path.lastIndexOf('.')).toLowerCase();
  if (extension === '.jpg' || extension === '.jpeg') return 'image/jpeg';
  if (extension === '.gif') return 'image/gif';
  if (extension === '.svg') return 'image/svg+xml';
  return 'image/png';
}

async function relationships(zip: JSZip, slidePath: string): Promise<Record<string, string>> {
  const name = slidePath.split('/').pop() ?? '';
  const relsPath = `${slidePath.slice(0, slidePath.lastIndexOf('/'))}/_rels/${name}.rels`;
  const file = zip.file(relsPath);
  if (!file) {
    return {};
  }
  const xml = new DOMParser().parseFromString(await file.async('text'), 'application/xml');
  const result: Record<string, string> = {};
  for (const relationship of Array.from(xml.getElementsByTagNameNS('*', 'Relationship'))) {
    const id = relationship.getAttribute('Id');
    const target = relationship.getAttribute('Target');
    if (id && target) {
      result[id] = resolvePath('ppt/slides', target);
    }
  }
  return result;
}

async function imageForPic(
  zip: JSZip,
  pic: Element,
  rels: Record<string, string>,
): Promise<string | null> {
  const blip = first(pic, 'blip');
  const embed = blip?.getAttribute('r:embed') ?? blip?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed');
  if (!embed) {
    return null;
  }
  const path = rels[embed];
  if (!path) {
    return null;
  }
  const file = zip.file(path);
  if (!file) {
    return null;
  }
  const base64 = await file.async('base64');
  return `data:${imageMime(path)};base64,${base64}`;
}

export async function parsePptx(data: ArrayBuffer): Promise<PptxDeck> {
  const zip = await JSZip.loadAsync(data);
  const presentationFile = zip.file('ppt/presentation.xml');
  if (!presentationFile) {
    throw new Error('The file is missing ppt/presentation.xml');
  }
  const presentation = new DOMParser().parseFromString(await presentationFile.async('text'), 'application/xml');
  const size = first(presentation, 'sldSz');
  const width = numberAttr(size, 'cx', DEFAULT_WIDTH);
  const height = numberAttr(size, 'cy', DEFAULT_HEIGHT);

  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/slide(\d+)\.xml$/)?.[1]) - Number(b.match(/slide(\d+)\.xml$/)?.[1]))
    .slice(0, MAX_SLIDES);

  const slides: PptxSlide[] = [];
  for (const [index, path] of slidePaths.entries()) {
    const file = zip.file(path);
    if (!file) {
      continue;
    }
    const document = new DOMParser().parseFromString(await file.async('text'), 'application/xml');
    const rels = await relationships(zip, path);
    const background =
      colorFromFill(first(document, 'bg'), '#ffffff');
    const shapes: PptxShape[] = [];
    for (const shape of all(document, 'sp')) {
      const parsed = shapeOf(shape, width, null);
      if (parsed) {
        shapes.push(parsed);
      }
    }
    for (const pic of all(document, 'pic')) {
      const parsed = shapeOf(pic, width, await imageForPic(zip, pic, rels));
      if (parsed) {
        shapes.push(parsed);
      }
    }
    shapes.sort((a, b) => a.y - b.y || a.x - b.x);
    slides.push({ index, background, shapes });
  }

  if (slides.length === 0) {
    throw new Error('The presentation contains no readable slides');
  }
  return { width, height, slides };
}
