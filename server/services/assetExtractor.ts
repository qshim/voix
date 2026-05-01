import * as pdfParseModule from 'pdf-parse';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { convert } from '@opendataloader/pdf';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

const pdfParse: any = (pdfParseModule as any).default ?? (pdfParseModule as any).PDFParse ?? pdfParseModule;

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  parser: 'opendataloader' | 'pdf-parse';
  markdown?: string;
  structuredJson?: string;
}

function ensureJavaOnPath() {
  const candidates = [
    '/opt/homebrew/opt/openjdk/bin',
    '/usr/local/opt/openjdk/bin',
  ];
  const javaBinDir = candidates.find((dir) => existsSync(join(dir, 'java')));
  if (!javaBinDir) return;
  const currentPath = process.env.PATH ?? '';
  const pathParts = currentPath.split(':').filter(Boolean);
  if (pathParts.includes(javaBinDir)) return;
  process.env.PATH = `${javaBinDir}:${currentPath}`;
}

function walkFiles(rootDir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(rootDir)) {
    const fullPath = join(rootDir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) out.push(...walkFiles(fullPath));
    else out.push(fullPath);
  }
  return out;
}

function pickGeneratedFile(outputDir: string, extensions: string[]): string | null {
  const lowerExts = extensions.map((ext) => ext.toLowerCase());
  const files = walkFiles(outputDir);
  return files.find((file) => lowerExts.some((ext) => file.toLowerCase().endsWith(ext))) ?? null;
}

function toSearchableText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^[#>\-*+\d.\s`]+/gm, '')
    .replace(/[_~`|]/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function derivePageCountFromJson(value: unknown): number {
  let maxPage = 0;
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!node || typeof node !== 'object') return;
    for (const [key, child] of Object.entries(node)) {
      if ((key === 'pageNumber' || key === 'page number') && typeof child === 'number') {
        maxPage = Math.max(maxPage, child);
      } else {
        visit(child);
      }
    }
  };
  visit(value);
  return maxPage;
}

async function extractWithOpenDataLoader(pdfPath: string): Promise<Omit<PdfExtractionResult, 'pageCount'> & { pageCount: number }> {
  ensureJavaOnPath();
  const outputDir = mkdtempSync(join(tmpdir(), 'opendl-'));
  try {
    await convert(pdfPath, {
      outputDir,
      format: ['markdown', 'json'],
      quiet: true,
      includeHeaderFooter: false,
      readingOrder: 'xycut',
      tableMethod: 'cluster',
    });
    const markdownPath = pickGeneratedFile(outputDir, ['.md', '.markdown']);
    const jsonPath = pickGeneratedFile(outputDir, ['.json']);
    if (!markdownPath || !jsonPath) {
      throw new Error('OpenDataLoader did not produce markdown/json output files');
    }

    const markdown = readFileSync(markdownPath, 'utf-8').trim();
    const structuredJson = readFileSync(jsonPath, 'utf-8').trim();
    const parsedJson = JSON.parse(structuredJson) as unknown;

    return {
      parser: 'opendataloader',
      text: toSearchableText(markdown),
      markdown,
      structuredJson,
      pageCount: derivePageCountFromJson(parsedJson),
    };
  } finally {
    rmSync(outputDir, { recursive: true, force: true });
  }
}

export async function extractPdfText(buffer: Buffer, pdfPath?: string): Promise<PdfExtractionResult> {
  let fallbackData: any = null;
  let fallbackPageCount = 0;
  try {
    fallbackData = await pdfParse(buffer);
    fallbackPageCount = fallbackData.numpages ?? 0;
  } catch {
    fallbackPageCount = 0;
  }

  if (pdfPath) {
    try {
      const extracted = await extractWithOpenDataLoader(pdfPath);
      return {
        ...extracted,
        pageCount: extracted.pageCount || fallbackPageCount,
      };
    } catch (error) {
      console.warn('OpenDataLoader PDF extraction failed, falling back to pdf-parse:', error);
    }
  }

  if (fallbackData) {
    return {
      text: (fallbackData.text || '').trim(),
      pageCount: fallbackData.numpages ?? 0,
      parser: 'pdf-parse',
    };
  }

  const data = await pdfParse(buffer);
  return { text: (data.text || '').trim(), pageCount: data.numpages ?? 0, parser: 'pdf-parse' };
}

export async function extractUrlContent(url: string): Promise<{ title: string; text: string }> {
  const { data: html } = await axios.get<string>(url, {
    timeout: 15000,
    headers: { 'User-Agent': 'Mozilla/5.0 (Presentation Agent)' },
  });
  const $ = cheerio.load(html);
  $('script, style, nav, footer, noscript').remove();
  const title = $('title').first().text().trim() || url;
  const text = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 20000);
  return { title, text };
}

export function parseFigmaUrl(url: string): { fileKey: string; nodeId?: string } | null {
  // https://figma.com/design/:fileKey/:fileName?node-id=1-2
  // https://figma.com/file/:fileKey/:fileName?node-id=1-2
  // https://figma.com/board/:fileKey/:fileName?node-id=1-2
  // https://figma.com/make/:makeFileKey/:fileName
  const match = url.match(/figma\.com\/(design|file|board|make)\/([a-zA-Z0-9]+)/);
  if (!match) return null;
  const fileKey = match[2];
  const nodeIdMatch = url.match(/node-id=([0-9-]+)/);
  const nodeId = nodeIdMatch ? nodeIdMatch[1].replace('-', ':') : undefined;
  return { fileKey, nodeId };
}
