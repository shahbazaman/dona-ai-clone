import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type PDFDocumentType from 'pdfkit';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { Recording } from '../models/index.js';
import { getDetail, recordingScope } from './recordingService.js';
import type { AuthCtx } from '../middleware/auth.js';

type Detail = Awaited<ReturnType<typeof getDetail>>;
const fmtDur = (s?: number | null) => (s == null ? '-' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
export const reportName = (d: Detail, ext: string) => `${(d.recording.agentName ?? 'call').replace(/[^\w-]+/g, '_')}_${new Date(d.recording.callDate ?? Date.now()).toISOString().slice(0, 10)}_${String(d.recording._id).slice(-6)}.${ext}`;

interface PdfFontSpec { path: string; regular?: string; bold?: string }
const PDF_FONT_CANDIDATES: PdfFontSpec[] = [
  { path: path.resolve(process.cwd(), 'assets/fonts/NotoSansMalayalam-Regular.ttf') },
  { path: 'C:\\Windows\\Fonts\\Nirmala.ttc', regular: 'NirmalaUI', bold: 'NirmalaUI-Bold' },
  { path: '/usr/share/fonts/truetype/noto/NotoSansMalayalam-Regular.ttf' },
  { path: '/usr/share/fonts/opentype/noto/NotoSansMalayalam-Regular.otf' },
];
let cachedPdfFont: PdfFontSpec | null | undefined;
function getPdfFont(): PdfFontSpec | null {
  if (cachedPdfFont !== undefined) return cachedPdfFont;
  cachedPdfFont = PDF_FONT_CANDIDATES.find((f) => existsSync(f.path)) ?? null;
  return cachedPdfFont;
}

const DOCX_FONT = { name: 'Nirmala UI', ascii: 'Nirmala UI', hAnsi: 'Nirmala UI', cs: 'Nirmala UI', eastAsia: 'Nirmala UI' };

const speakerLabel = (d: Detail, id?: string | null) => d.transcript?.speakers?.find((s) => s.id === id)?.label ?? id ?? 'Speaker';
function transcriptLines(d: Detail, lang?: string): string[] {
  const tr = lang ? d.translations?.find((t) => t.targetLanguage === lang) : undefined;
  const segs = tr?.translatedSegments?.length ? tr.translatedSegments : (d.transcript?.segments ?? []);
  return segs.map((s) => `${s.start != null ? `[${fmtDur(s.start)}] ` : ''}${speakerLabel(d, s.speakerId)}: ${s.text}`);
}
const aiNote = 'AI-generated content. Scores and summaries can be wrong and are not verified facts.';

export function buildTxt(d: Detail, lang?: string): string {
  return [`Call transcript${lang ? ` (${lang})` : ''}`, `Agent: ${d.recording.agentName ?? '-'}   Contact: ${d.recording.contactName ?? d.recording.phoneNumber ?? '-'}`,
    `Date: ${d.recording.callDate?.toISOString?.() ?? '-'}   Duration: ${fmtDur(d.recording.duration)}`, '', ...transcriptLines(d, lang), '', aiNote].join('\n');
}

function sections(d: Detail, lang?: string): { title: string; lines: string[] }[] {
  const s = d.summary; const an = d.analysis;
  const tr = lang && d.translations?.some((t) => t.targetLanguage === lang);
  return [
    { title: 'Call information', lines: [`Agent: ${d.recording.agentName ?? '-'}`, `Contact: ${d.recording.contactName ?? '-'} ${d.recording.phoneNumber ?? ''}`, `Date: ${d.recording.callDate?.toISOString?.() ?? '-'}`, `Duration: ${fmtDur(d.recording.duration)}`, `Direction: ${d.recording.direction}`] },
    { title: 'Summary', lines: s ? [s.overview ?? '', ...(s.keyPoints ?? []).map((x) => `• ${x}`), `Outcome: ${s.outcome ?? '-'}`] : ['Not available'] },
    { title: 'Action items', lines: (s?.actionItems ?? []).map((x) => `• ${x}`) },
    { title: 'Insights (AI-generated)', lines: an ? [`Sentiment: ${an.sentiment}`, `Intent: ${an.customerIntent}`, `Urgency: ${an.urgency}`, `Resolution: ${an.resolutionStatus}`, `Topics: ${(an.topics ?? []).join(', ')}`] : ['Not available'] },
    { title: 'Performance (AI-generated, not verified)', lines: (an?.performanceScores ?? []).map((p) => `${p.dimension}: ${p.score ?? 'insufficient evidence'} - ${p.reason}`) },
    { title: tr ? `Transcript (${lang})` : 'Transcript', lines: transcriptLines(d, lang) },
  ];
}

function loadPdfKit(): typeof PDFDocumentType {
  // Load CJS pdfkit lazily via createRequire so CJS bundlers (Vercel) avoid unicode-properties' top-level import.meta.url crash.
  const baseUrl = import.meta.url || pathToFileURL(path.join(process.cwd(), 'package.json')).href;
  const req = createRequire(baseUrl);
  const mod = req('pdfkit') as { default?: typeof PDFDocumentType } | typeof PDFDocumentType;
  return (typeof mod === 'function' ? mod : mod.default!) as typeof PDFDocumentType;
}

export function buildPdf(d: Detail, lang?: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const PDFDocument = loadPdfKit();
    const doc = new PDFDocument({ margin: 50, info: { Title: 'Call report' } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c)); doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject);
    const f = getPdfFont();
    let bodyFont = 'Helvetica';
    let boldFont = 'Helvetica-Bold';
    if (f) {
      doc.registerFont('ReportBody', f.path, f.regular);
      doc.registerFont('ReportBold', f.path, f.bold ?? f.regular);
      bodyFont = 'ReportBody';
      boldFont = 'ReportBold';
    }
    doc.font(boldFont).fontSize(20).text('Call report', { underline: false }).moveDown(0.5);
    for (const sec of sections(d, lang)) {
      doc.font(boldFont).fontSize(13).fillColor('#7c49e3').text(sec.title).moveDown(0.2);
      doc.font(bodyFont).fontSize(10).fillColor('#111');
      (sec.lines.length ? sec.lines : ['-']).forEach((l) => doc.text(l));
      doc.moveDown();
    }
    doc.font(bodyFont).fontSize(8).fillColor('#666').text(aiNote);
    doc.end();
  });
}

export async function buildDocx(d: Detail, lang?: string): Promise<Buffer> {
  const children: Paragraph[] = [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: 'Call report', font: DOCX_FONT, bold: true })] })];
  for (const sec of sections(d, lang)) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: sec.title, font: DOCX_FONT, bold: true })] }));
    (sec.lines.length ? sec.lines : ['-']).forEach((l) => children.push(new Paragraph({ children: [new TextRun({ text: l, font: DOCX_FONT })] })));
  }
  children.push(new Paragraph({ children: [new TextRun({ text: aiNote, font: DOCX_FONT, italics: true, size: 16 })] }));
  return Packer.toBuffer(new Document({
    styles: {
      default: {
        document: { run: { font: DOCX_FONT } },
        title: { run: { font: DOCX_FONT, bold: true } },
        heading2: { run: { font: DOCX_FONT, bold: true } },
      },
    },
    sections: [{ children }],
  }));
}

/** Prevents spreadsheet formula injection from AI/user supplied text. */
export const csvCell = (v: unknown): string => {
  let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export async function analyticsCsv(a: AuthCtx, from?: Date, to?: Date): Promise<string> {
  const f = { ...recordingScope(a), ...(from || to ? { callDate: { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } } : {}) };
  const rows = await Recording.find(f).sort({ callDate: -1 }).limit(10_000).lean();
  const head = ['Date', 'Agent', 'Contact', 'Phone', 'Direction', 'DurationSeconds', 'Language', 'Status', 'Sentiment', 'Professional', 'Happiness', 'Service'];
  return [head.join(','), ...rows.map((r) => [r.callDate, r.agentName, r.contactName, r.phoneNumber, r.direction, r.duration, r.language, r.status, r.sentiment, r.scores?.professional, r.scores?.happiness, r.scores?.service].map(csvCell).join(','))].join('\n');
}
