import pdf from 'pdf-parse';
import { parse } from 'csv-parse/sync';
import type { DocumentFormat, ExtractedFact } from '../types/index.js';

const MAX_CHARS = Number(process.env.MAX_TOTAL_TEXT_CHARS ?? 60000);
export async function extractDocument(buffer: Buffer, format: DocumentFormat): Promise<{ text: string; limitations: string[] }> {
  let text = '';
  const limitations: string[] = [];
  if (format === 'pdf') {
    const parsed = await pdf(buffer);
    text = parsed.text;
    if (!text.trim()) limitations.push('PDF contains no extractable text; OCR is not configured in this MVP.');
  } else if (format === 'txt') {
    text = buffer.toString('utf8');
  } else {
    const rows = parse(buffer.toString('utf8'), { columns: false, skip_empty_lines: true, relax_quotes: true }) as string[][];
    text = rows.map((row, index) => `Row ${index + 1}: ${row.join(' | ')}`).join('\n');
  }
  if (!text.trim()) throw new Error('No readable text could be extracted from this document.');
  if (text.length > MAX_CHARS) {
    text = text.slice(0, MAX_CHARS);
    limitations.push(`Content was truncated to ${MAX_CHARS.toLocaleString()} characters to keep analysis bounded.`);
  }
  return { text, limitations };
}

const patterns: Array<[string, RegExp]> = [
  ['company_name', /(?:company|legal name|applicant name)\s*[:\-]\s*([^\n,;]+)/i],
  ['address', /(?:registered address|address)\s*[:\-]\s*([^\n;]+)/i],
  ['revenue', /(?:annual revenue|revenue|turnover)\s*[:\-]\s*([\w₹$,. ]+)/i],
  ['license_number', /(?:licen[cs]e(?: number| no\.)?|registration number)\s*[:\-]\s*([\w\-/]+)/i],
  ['effective_date', /(?:effective date|issue date|issued on)\s*[:\-]\s*([\w,./ -]+)/i],
  ['expiry_date', /(?:expiry date|expires on|valid until)\s*[:\-]\s*([\w,./ -]+)/i],
  ['obligation', /(?:obligation|payment terms|repayment terms)\s*[:\-]\s*([^\n]+)/i]
];
export function extractFacts(text: string): ExtractedFact[] {
  const facts: ExtractedFact[] = [];
  for (const [field, pattern] of patterns) {
    const match = pattern.exec(text);
    if (match?.[1]) {
      const value = match[1].trim().replace(/[.;]+$/, '');
      const index = match.index;
      const before = text.slice(0, index);
      const line = before.split('\n').length;
      facts.push({ field, value, evidence: `Line ${line}: ${text.split('\n')[line - 1]?.trim().slice(0, 240) ?? match[0]}` });
    }
  }
  return facts;
}
