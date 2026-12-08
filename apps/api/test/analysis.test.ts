import { describe, expect, it } from 'vitest';
import { extractFacts } from '../src/services/documentProcessor.js';

describe('document fact extraction', () => {
  it('extracts labelled facts with evidence line references', () => {
    const text = 'Company: Northstar Foods Pvt Ltd\nAddress: 12 Lake Road, Pune\nAnnual Revenue: INR 5,00,000';
    const facts = extractFacts(text);
    expect(facts).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'company_name', value: 'Northstar Foods Pvt Ltd', evidence: expect.stringContaining('Line 1') }),
      expect.objectContaining({ field: 'address', value: '12 Lake Road, Pune' }),
      expect.objectContaining({ field: 'revenue', value: 'INR 5,00,000' })
    ]));
  });
  it('does not invent facts when labels are absent', () => {
    expect(extractFacts('A generic paragraph with no labelled data.')).toHaveLength(0);
  });
});
