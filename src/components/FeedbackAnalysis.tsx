import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { FeedbackCategory, FeedbackEntry } from '../types';
import { postJson } from '../utils/api';
import { ErrorBanner } from './BrandMark';

interface FeedbackAnalysisProps {
  entries: FeedbackEntry[];
  onAdd: (entry: FeedbackEntry) => void;
  onDelete: (id: string) => void;
}

interface FeedbackAiResult {
  executiveSummary: string;
  sentimentCounts: { positive: number; neutral: number; negative: number };
  commonIssues: Array<{
    theme: string;
    category: string;
    severity: string;
    mentions: number;
    summary: string;
  }>;
  strengths: string[];
  actionPlan: string[];
}

const CATEGORIES: FeedbackCategory[] = [
  'Academics',
  'Labs & IT',
  'Infrastructure',
  'Library',
  'Hostel & Dining',
  'Placement',
];

export function FeedbackAnalysis({ entries, onAdd, onDelete }: FeedbackAnalysisProps) {
  const [category, setCategory] = useState<FeedbackCategory>('Academics');
  const [department, setDepartment] = useState('AI & ML');
  const [rating, setRating] = useState(4);
  const [comment, setComment] = useState('');
  const [filterCat, setFilterCat] = useState<string>('All');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<FeedbackAiResult | null>(null);

  const visibleEntries =
    filterCat === 'All' ? entries : entries.filter((e) => e.category === filterCat);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    onAdd({
      id: `fb-${Date.now()}`,
      studentLabel: 'Student · Sem 1',
      department,
      category,
      rating,
      comment: comment.trim(),
      date: new Date().toISOString().slice(0, 10),
    });
    setComment('');
  };

  const handleAnalyze = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await postJson<{ analysis: FeedbackAiResult }>('/api/ai/analyze-feedback', {
        entries,
      });
      setAnalysis(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze feedback.');
    } finally {
      setLoading(false);
    }
  };

  const totalSentiment = analysis
    ? Math.max(
        1,
        analysis.sentimentCounts.positive +
          analysis.sentimentCounts.neutral +
          analysis.sentimentCounts.negative
      )
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Feedback Analysis</h1>
          <p className="text-sm text-slate-600 mt-1">
            Collect student feedback and use AI to detect sentiment balance, recurring issues, and action priorities.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={loading || entries.length === 0}
          className="px-4 py-2 text-xs font-semibold text-white bg-maroon-800 hover:bg-maroon-900 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
        >
          {loading ? 'Analyzing feedback...' : 'Analyze with AI'}
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={handleAnalyze} />}

      {analysis && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">AI Feedback Synthesis</h2>
            <p className="text-sm leading-relaxed text-slate-600 mt-1">{analysis.executiveSummary}</p>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap justify-between text-xs text-slate-600 font-mono tabular-nums gap-2">
              <span className="text-emerald-800">Positive: {analysis.sentimentCounts.positive}</span>
              <span className="text-slate-600">Neutral: {analysis.sentimentCounts.neutral}</span>
              <span className="text-red-800">Negative: {analysis.sentimentCounts.negative}</span>
            </div>
            <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
              <div
                className="bg-emerald-700 h-full"
                style={{ width: `${(analysis.sentimentCounts.positive / totalSentiment) * 100}%` }}
              />
              <div
                className="bg-slate-400 h-full"
                style={{ width: `${(analysis.sentimentCounts.neutral / totalSentiment) * 100}%` }}
              />
              <div
                className="bg-red-700 h-full"
                style={{ width: `${(analysis.sentimentCounts.negative / totalSentiment) * 100}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-3 border-t border-slate-100">
            <div className="lg:col-span-7 space-y-3">
              <h3 className="text-xs font-semibold text-slate-800">Common Issues Identified</h3>
              <div className="divide-y divide-slate-100">
                {analysis.commonIssues.map((issue, i) => (
                  <div key={i} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">{issue.theme}</p>
                      <span className="text-xs text-slate-500 font-mono shrink-0">
                        {issue.severity} · {issue.mentions} mentions
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{issue.category} — {issue.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-2">Strengths</h3>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                  {analysis.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-2">Prioritized Action Plan</h3>
                <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-700">
                  {analysis.actionPlan.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Submit Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Submit Anonymous Feedback</h2>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-700">
              <span className="block mb-1">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-700">
              <span className="block mb-1">Branch</span>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                <option>AI & ML</option>
                <option>CSE</option>
                <option>Data Science</option>
                <option>ISE</option>
                <option>ECE</option>
              </select>
            </label>
          </div>

          <div>
            <p className="text-xs text-slate-700 mb-1.5">
              Rating: <span className="font-mono font-semibold">{rating} / 5</span>
            </p>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRating(r)}
                  className={`flex-1 py-1.5 text-xs font-mono font-semibold border rounded cursor-pointer ${
                    rating === r
                      ? 'bg-maroon-800 border-maroon-800 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-xs text-slate-700">
            <span className="block mb-1">Feedback Comment</span>
            <textarea
              required
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share constructive feedback on lectures, labs, library, or facilities..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </label>

          <button
            type="submit"
            disabled={!comment.trim()}
            className="w-full px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md cursor-pointer"
          >
            Submit Feedback
          </button>
        </form>

        {/* Entries List */}
        <section className="lg:col-span-8 space-y-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {['All', ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                  filterCat === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {visibleEntries.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                No feedback entries in this category yet.
              </p>
            ) : (
              visibleEntries.map((item) => (
                <article key={item.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-slate-800">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.department}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Rating {item.rating}/5</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{item.date}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-700">{item.comment}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="text-slate-400 hover:text-red-700 transition-colors shrink-0 cursor-pointer"
                    aria-label="Remove feedback entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
