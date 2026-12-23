import { useEffect, useState } from 'react';
import { Check, Copy, Download, Loader2, Play } from 'lucide-react';
import type { CurriculumFile, EvaluationReport } from '../types/travel.ts';
import { fetchCurriculumFiles, runEvaluationSuite } from '../lib/api.ts';

export function CurriculumAndEvalView() {
  const [subTab, setSubTab] = useState<'blueprints' | 'evaluation'>('blueprints');
  const [files, setFiles] = useState<CurriculumFile[]>([]);
  const [activePath, setActivePath] = useState<string>('');
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const [includeLivePing, setIncludeLivePing] = useState(false);
  const [runningEval, setRunningEval] = useState(false);
  const [report, setReport] = useState<EvaluationReport | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchCurriculumFiles()
      .then((list) => {
        if (!mounted) return;
        setFiles(list);
        if (list[0]) setActivePath(list[0].path);
      })
      .catch(() => {
        // Leave empty
      })
      .finally(() => {
        if (mounted) setLoadingFiles(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activeFile = files.find((f) => f.path === activePath) ?? files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopiedPath(activeFile.path);
    setTimeout(() => setCopiedPath(null), 1800);
  };

  const handleDownload = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.path.split('/').pop() || 'file.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunEval = async () => {
    setRunningEval(true);
    setEvalError(null);
    try {
      const res = await runEvaluationSuite(includeLivePing);
      setReport(res);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Evaluation run failed.');
    } finally {
      setRunningEval(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E8F0] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#64748B]">
            Course objectives 1–5 · Reference code & verification
          </p>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
            Curriculum Blueprints & Testing
          </h2>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSubTab('blueprints')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'blueprints'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Reference Code
          </button>
          <button
            type="button"
            onClick={() => setSubTab('evaluation')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'evaluation'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Evaluation Suite
          </button>
        </div>
      </div>

      {subTab === 'blueprints' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0] overflow-hidden">
            {loadingFiles ? (
              <div className="p-5 text-xs text-[#64748B]">Loading reference modules...</div>
            ) : (
              files.map((file) => {
                const selected = file.path === activeFile?.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setActivePath(file.path)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      selected ? 'bg-[#0F5257]/[0.06]' : 'hover:bg-[#F8F9FA]'
                    }`}
                  >
                    <p className="text-xs text-[#64748B]">
                      Objective {file.objective} · {file.language}
                    </p>
                    <p className="text-sm font-semibold text-[#0F172A] mt-0.5">{file.title}</p>
                    <p className="text-xs font-mono text-[#64748B] mt-0.5 truncate">{file.path}</p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            {activeFile ? (
              <>
                <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-[#F8F9FA]">
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-mono text-xs text-[#0F5257] font-medium truncate">
                      {activeFile.path}
                    </p>
                    <p className="text-xs text-[#475569]">{activeFile.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8F9FA] whitespace-nowrap cursor-pointer"
                    >
                      {copiedPath === activeFile.path ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8F9FA] whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Download
                    </button>
                  </div>
                </div>
                <pre className="p-5 text-xs font-mono text-[#0F172A] bg-[#FCFCFD] overflow-x-auto leading-relaxed max-h-[540px]">
                  <code>{activeFile.content}</code>
                </pre>
              </>
            ) : (
              <div className="p-8 text-sm text-[#64748B]">Select a file to inspect.</div>
            )}
          </div>
        </div>
      )}

      {subTab === 'evaluation' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-[#0F172A]">
                Run End-to-End Verification Checks
              </h3>
              <p className="text-xs text-[#475569]">
                Exercises request validation rules, malformed input rejection, checkpoint atomic I/O, and curriculum artifact readiness.
              </p>
              <label className="inline-flex items-center gap-2 pt-2 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLivePing}
                  onChange={(e) => setIncludeLivePing(e.target.checked)}
                  className="rounded border-[#CBD5E1]"
                />
                Include live AI model connectivity probe
              </label>
            </div>
            <button
              type="button"
              onClick={handleRunEval}
              disabled={runningEval}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F5257] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B3F43] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {runningEval ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Running checks...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  Run Suite
                </>
              )}
            </button>
          </div>

          {evalError && (
            <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-3">
              {evalError}
            </p>
          )}

          {report && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8F9FA] flex items-center justify-between text-sm">
                <span className="font-semibold text-[#0F172A]">
                  {report.passedCount} of {report.totalCount} checks passed
                </span>
                <span className="text-xs font-mono text-[#64748B]">
                  {new Date(report.runAt).toLocaleTimeString()}
                </span>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#475569]">
                    <th className="py-3 px-5">Objective</th>
                    <th className="py-3 px-5">Check</th>
                    <th className="py-3 px-5">Result</th>
                    <th className="py-3 px-5">Details</th>
                    <th className="py-3 px-5 text-right">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {report.checks.map((check) => (
                    <tr key={check.id}>
                      <td className="py-3.5 px-5 text-xs text-[#64748B] whitespace-nowrap">
                        {check.objective}
                      </td>
                      <td className="py-3.5 px-5 font-medium text-[#0F172A]">{check.name}</td>
                      <td className="py-3.5 px-5 text-xs font-semibold whitespace-nowrap">
                        <span className={check.passed ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                          {check.passed ? 'Passed' : 'Failed'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#475569]">{check.detail}</td>
                      <td className="py-3.5 px-5 text-right font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                        {check.latencyMs}ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
