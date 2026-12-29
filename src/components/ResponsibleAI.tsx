import { useState } from 'react';
import { postJson } from '../utils/api';
import { ErrorBanner } from './BrandMark';

interface ResponsibleAIProps {
  checks: Record<string, boolean>;
  onToggleCheck: (key: string) => void;
}

interface AuditResult {
  riskLevel: string;
  verdict: string;
  privacyRisks: string[];
  biasAndFairness: string[];
  safeguards: string[];
  policyNote: string;
}

const PRINCIPLES = [
  {
    key: 'privacy',
    title: 'Data Privacy & Anonymization',
    detail: 'Strip student names, USNs, and contact details before passing cohort metrics into external AI prompts.',
  },
  {
    key: 'humanReview',
    title: 'Human-in-the-Loop Oversight',
    detail: 'Faculty advisors must review AI-flagged attendance alerts, generated quizzes, and official notices before action.',
  },
  {
    key: 'attribution',
    title: 'Transparent AI Disclosure',
    detail: 'Clearly indicate when notes, announcements, or recommendations were assisted by generative AI tools.',
  },
  {
    key: 'biasCheck',
    title: 'Regular Bias & Fairness Audits',
    detail: 'Verify that performance predictions and career guidance do not favor specific branches or demographics.',
  },
  {
    key: 'integrity',
    title: 'Academic Integrity Standards',
    detail: 'Use AI tutoring to clarify concepts and practice reasoning—never submit unedited AI outputs as original work.',
  },
  {
    key: 'consent',
    title: 'Informed Campus Consent',
    detail: 'Inform students when aggregated feedback or anonymized metrics are processed by campus analytics tools.',
  },
];

export function ResponsibleAI({ checks, onToggleCheck }: ResponsibleAIProps) {
  const [useCase, setUseCase] = useState(
    'Automatically emailing warning notices to students whose attendance falls below 75% without advisor review.'
  );
  const [dataUsed, setDataUsed] = useState(
    'Student USN, name, department, attendance count, medical leave notes'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audit, setAudit] = useState<AuditResult | null>(null);

  const completed = PRINCIPLES.filter((p) => checks[p.key]).length;

  const handleAudit = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await postJson<{ audit: AuditResult }>('/api/ai/ethics-audit', {
        useCase,
        dataUsed,
      });
      setAudit(res.audit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete ethics audit.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Responsible AI Usage</h1>
        <p className="text-sm text-slate-600 mt-1">
          Campus governance principles, compliance checklist, and an interactive ethics & bias review tool.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Governance Checklist */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Campus AI Ethics Checklist</h2>
            <span className="text-xs font-mono font-semibold tabular-nums text-maroon-800">
              {completed} / {PRINCIPLES.length} verified
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {PRINCIPLES.map((p) => {
              const checked = Boolean(checks[p.key]);
              return (
                <label
                  key={p.key}
                  className="py-3.5 flex items-start gap-3 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleCheck(p.key)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-maroon-800 cursor-pointer"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">{p.title}</p>
                    <p className="text-xs leading-relaxed text-slate-600 mt-0.5">{p.detail}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </section>

        {/* Ethics & Bias Audit Tool */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">AI Use-Case Risk Reviewer</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Evaluate a planned campus AI workflow for privacy, fairness, and policy alignment.
            </p>
          </div>

          <label className="block text-xs text-slate-700">
            <span className="block font-medium mb-1.5">Proposed Use Case or Prompt</span>
            <textarea
              rows={3}
              value={useCase}
              onChange={(e) => setUseCase(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            />
          </label>

          <label className="block text-xs text-slate-700">
            <span className="block font-medium mb-1.5">Data Fields Involved</span>
            <input
              type="text"
              value={dataUsed}
              onChange={(e) => setDataUsed(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            />
          </label>

          <button
            type="button"
            disabled={loading || !useCase.trim()}
            onClick={handleAudit}
            className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-maroon-800 hover:bg-maroon-900 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
          >
            {loading ? 'Reviewing safeguards...' : 'Run Ethics Review'}
          </button>

          {error && <ErrorBanner message={error} onRetry={handleAudit} />}

          {audit && (
            <div className="pt-4 border-t border-slate-200 space-y-4 text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-semibold text-slate-900">Assessment Verdict</h3>
                <span className="text-xs font-mono font-semibold text-maroon-800">
                  Risk: {audit.riskLevel}
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">{audit.verdict}</p>

              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-800 mb-1">Privacy Risks</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {audit.privacyRisks.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 mb-1">Bias & Fairness Considerations</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {audit.biasAndFairness.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 mb-1">Required Safeguards</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {audit.safeguards.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 p-3 rounded-md">
                {audit.policyNote}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
