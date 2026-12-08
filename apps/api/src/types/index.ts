export type DocumentFormat = 'pdf' | 'txt' | 'csv';
export interface ExtractedFact { field: string; value: string; evidence: string; page?: number; }
export interface DocumentRecord { id: string; filename: string; format: DocumentFormat; extractedText: string; uploadedAt: string; status: 'processed' | 'failed'; error?: string; }
export interface Finding { type: 'discrepancy' | 'missing' | 'insight'; field: string; explanation: string; severity: 'low' | 'medium' | 'high'; sources: Array<{ documentId: string; filename: string; value?: string; evidence: string }>; }
export interface AnalysisResult { summary: string; findings: Finding[]; extractedFacts: Array<{ documentId: string; filename: string; facts: ExtractedFact[] }>; limitations: string[]; provider: 'mock' | 'llm'; }
