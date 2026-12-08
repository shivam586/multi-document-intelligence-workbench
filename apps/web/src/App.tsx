import { useMemo, useRef, useState } from 'react';
import { Activity, AlertCircle, ArrowRight, Check, CheckCircle2, ChevronDown, Clipboard, File, FileCheck2, FileText, Files, Loader2, Plus, ScanSearch, ShieldCheck, Sparkles, UploadCloud, X } from 'lucide-react';
import { runAnalysis, uploadDocuments, type Analysis, type UploadedDocument } from './lib/api';
const examples = [
  'Compare all key information across these documents and identify inconsistencies.',
  'Extract company names, addresses, licence details, revenue figures and key dates. Highlight missing information.',
  'Compare the financial position of the companies represented in these documents.'
];
function App() {
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [prompt, setPrompt] = useState(examples[0]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const usable = useMemo(() => documents.filter(d => d.status === 'processed'), [documents]);
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(''); setUploadBusy(true);
    try {
      const result = await uploadDocuments(Array.from(files));
      setDocuments(old => [...result, ...old]);
      setSelected(old => [...new Set([...old, ...result.filter(d => d.status === 'processed').map(d => d.id)])]);
      const failures = result.filter(d => d.status === 'failed');
      if (failures.length) setError(failures.map(d => `${d.filename}: ${d.error}`).join(' · '));
    } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed'); }
    finally { setUploadBusy(false); if (inputRef.current) inputRef.current.value = ''; }
  };
  const analyse = async () => {
    if (!prompt.trim() || !selected.length) return;
    setBusy(true); setError(''); setAnalysis(null);
    try { setAnalysis(await runAnalysis(prompt, selected)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Analysis failed'); }
    finally { setBusy(false); }
  };
  const toggle = (id: string) => setSelected(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  const copy = async () => { if (!analysis) return; await navigator.clipboard.writeText(JSON.stringify(analysis.result, null, 2)); setCopied(true); window.setTimeout(() => setCopied(false), 1800); };
  const remove = (id: string) => { setDocuments(old => old.filter(d => d.id !== id)); setSelected(old => old.filter(x => x !== id)); if (analysis) setAnalysis(null); };
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Files size={20}/></div><div><strong>DocuLens</strong><span>INTELLIGENCE WORKBENCH</span></div></div>
      <div className="workspace-label">WORKSPACE</div><div className="nav-item active"><ScanSearch size={17}/> Document analysis</div><div className="nav-item muted"><Activity size={17}/> Activity</div>
      <div className="sidebar-bottom"><div className="secure-card"><ShieldCheck size={17}/><div><b>Private workspace</b><span>Files are processed locally by this app.</span></div></div><div className="user-row"><div className="avatar">DW</div><div><b>Demo workspace</b><span>Local environment</span></div><ChevronDown size={15}/></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>Document analysis</b></div><div className="top-actions"><span className="status-dot"/> System operational <div className="top-avatar">DW</div></div></header>
      <div className="content">
        <section className="page-heading"><div><div className="eyebrow"><Sparkles size={14}/> AI-POWERED DOCUMENT REVIEW</div><h1>Multi-document intelligence</h1><p>Bring your documents together. Find the details, differences, and decisions that matter.</p></div><div className="heading-chip"><ShieldCheck size={15}/> Evidence-backed analysis</div></section>
        <div className="workspace-grid">
          <section className="panel source-panel">
            <div className="panel-heading"><div className="step-number">01</div><div><h2>Source documents</h2><p>Upload and select files to include in your analysis.</p></div><span className="count-pill">{usable.length} ready</span></div>
            <div className="dropzone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void onFiles(e.dataTransfer.files); }} onClick={() => inputRef.current?.click()} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') inputRef.current?.click(); }}>
              <input ref={inputRef} type="file" accept=".pdf,.txt,.csv,application/pdf,text/plain,text/csv" multiple hidden onChange={e => void onFiles(e.target.files)}/>
              <div className="upload-icon">{uploadBusy ? <Loader2 className="spin" size={23}/> : <UploadCloud size={23}/>}</div><b>{uploadBusy ? 'Processing documents…' : 'Drop files here or browse'}</b><span>PDF, TXT, CSV · Up to 10 MB per file</span>
            </div>
            <div className="file-list-heading"><span>UPLOADED FILES</span><span>{documents.length} total</span></div>
            {documents.length === 0 ? <div className="empty-files"><Files size={23}/><b>No documents yet</b><span>Add at least one document to begin.</span></div> : <div className="file-list">{documents.map(doc => <div className={`file-row ${selected.includes(doc.id) ? 'selected' : ''}`} key={doc.id}>
              <button className={`select-file ${selected.includes(doc.id) ? 'checked' : ''}`} onClick={() => doc.status === 'processed' && toggle(doc.id)} aria-label={`Select ${doc.filename}`}>{selected.includes(doc.id) && <Check size={13}/>}</button>
              <div className={`file-icon ${doc.format}`}><FileText size={17}/></div><div className="file-meta"><b title={doc.filename}>{doc.filename}</b><span>{doc.format.toUpperCase()} · {doc.status === 'processed' ? 'Ready to analyse' : doc.error ?? 'Processing failed'}</span></div>
              {doc.status === 'processed' ? <CheckCircle2 className="file-ok" size={16}/> : <AlertCircle className="file-error" size={16}/>}<button className="icon-button" onClick={() => remove(doc.id)} aria-label="Remove file"><X size={15}/></button>
            </div>)}</div>}
            <div className="source-footer"><span><ShieldCheck size={14}/> Synthetic data recommended</span><span>Max 10 files</span></div>
          </section>
          <section className="panel instruction-panel">
            <div className="panel-heading"><div className="step-number">02</div><div><h2>Analysis instruction</h2><p>Tell the AI what to look for across your documents.</p></div></div>
            <label className="field-label" htmlFor="prompt">YOUR INSTRUCTION</label><textarea id="prompt" value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="e.g. Compare the company details and identify any inconsistencies…" maxLength={2000}/><div className="textarea-meta"><span>Be specific for more useful results</span><span>{prompt.length}/2,000</span></div>
            <div className="suggestions-label">TRY AN EXAMPLE</div><div className="suggestions">{examples.map((example, i) => <button key={i} className={`suggestion ${prompt === example ? 'chosen' : ''}`} onClick={() => setPrompt(example)}>{example}<ArrowRight size={14}/></button>)}</div>
            <button className="analyse-button" disabled={busy || !selected.length || prompt.trim().length < 5} onClick={() => void analyse()}>{busy ? <><Loader2 className="spin" size={17}/> Analysing documents…</> : <><Sparkles size={17}/> Analyse {selected.length || ''} document{selected.length === 1 ? '' : 's'} <ArrowRight size={16}/></>}</button>
            <div className="analysis-note"><ShieldCheck size={14}/> Each document is processed independently before cross-document comparison.</div>
          </section>
        </div>
        {error && <div className="error-banner"><AlertCircle size={17}/><span>{error}</span><button onClick={() => setError('')}><X size={15}/></button></div>}
        <section className="results-section">
          <div className="results-heading"><div><div className="eyebrow">03 · OUTPUT</div><h2>Analysis results</h2><p>Structured findings with traceable document evidence.</p></div>{analysis && <button className="copy-button" onClick={() => void copy()}>{copied ? <Check size={15}/> : <Clipboard size={15}/>} {copied ? 'Copied' : 'Copy results'}</button>}</div>
          {!analysis && !busy ? <div className="results-empty"><div className="result-empty-icon"><FileCheck2 size={25}/></div><b>Your findings will appear here</b><span>Upload documents, write an instruction, and run an analysis to see the results.</span></div> : busy ? <div className="results-empty"><Loader2 className="spin" size={26}/><b>Reviewing your documents</b><span>Extracting facts and checking for cross-document inconsistencies…</span></div> : analysis && <div className="results-content">
            <div className="summary-card"><div className="summary-icon"><Sparkles size={18}/></div><div><div className="result-label">CONSOLIDATED SUMMARY <span className={`provider-tag ${analysis.result.provider}`}>{analysis.result.provider === 'llm' ? 'LLM ANALYSIS' : 'RULE-BASED DEMO'}</span></div><p>{analysis.result.summary}</p></div></div>
            <div className="finding-header"><b>Findings</b><span>{analysis.result.findings.length} item(s)</span></div>
            {analysis.result.findings.map((finding, index) => <article className="finding-card" key={`${finding.field}-${index}`}><div className="finding-top"><span className={`finding-type ${finding.type}`}>{finding.type}</span><span className={`severity ${finding.severity}`}>{finding.severity} priority</span></div><h3>{finding.field.replace(/_/g, ' ')}</h3><p>{finding.explanation}</p><div className="evidence-list">{finding.sources.map((source, i) => <div className="evidence-row" key={`${source.documentId}-${i}`}><File size={14}/><div><b>{source.filename}</b>{source.value && <span className="evidence-value">Value: {source.value}</span>}<small>{source.evidence}</small></div></div>)}</div></article>)}
            <div className="facts-card"><div className="facts-title"><b>Extracted facts</b><span>Per-document extraction</span></div>{analysis.result.extractedFacts.map(doc => <div className="fact-doc" key={doc.documentId}><b>{doc.filename}</b>{doc.facts.length ? <div className="fact-grid">{doc.facts.map(f => <div className="fact" key={f.field}><span>{f.field.replace(/_/g, ' ')}</span><b>{f.value}</b><small>{f.evidence}</small></div>)}</div> : <small>No labelled facts detected.</small>}</div>)}</div>
            {analysis.result.limitations.length > 0 && <div className="limitations"><b><AlertCircle size={15}/> Limitations & review notes</b><ul>{analysis.result.limitations.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
          </div>}
        </section>
        <footer className="footer"><span>DocuLens Workbench <span>·</span> Assessment MVP</span><span>AI findings require human verification</span></footer>
      </div>
    </main>
  </div>;
}
export default App;
