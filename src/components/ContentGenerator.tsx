import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { downloadTextFile, postJson } from '../utils/api';
import { ErrorBanner } from './BrandMark';
import { MarkdownView } from './MarkdownView';

type ContentType = 'assignment' | 'announcement' | 'quiz_sheet' | 'report';

const CONTENT_TYPES: Array<{ id: ContentType; label: string; sampleTitle: string; sampleDetails: string }> = [
  {
    id: 'assignment',
    label: 'Assignment',
    sampleTitle: 'Unit 2 Assignment: Informed Search & Constraint Satisfaction',
    sampleDetails: 'Weightage: 10 Marks. Include 2 analytical problems, 1 Python implementation task, and a clear grading rubric. Due in 10 days.',
  },
  {
    id: 'announcement',
    label: 'Announcement',
    sampleTitle: 'GM University Smart Campus AI Hackathon Registrations Open',
    sampleDetails: 'Date: Jan 16, 2027, 9 AM - 6 PM. Venue: Innovation Auditorium, Block A. Teams of up to 4 Semester 1 students.',
  },
  {
    id: 'quiz_sheet',
    label: 'Quiz Paper',
    sampleTitle: 'Internal Assessment Quiz: Foundations of Artificial Intelligence',
    sampleDetails: '20 Marks, 30 Minutes. Cover Intelligent Agents, BFS/DFS, Knowledge Representation, and Responsible AI.',
  },
  {
    id: 'report',
    label: 'Report',
    sampleTitle: 'Semester 1 Mid-Term Attendance & Lab Readiness Summary',
    sampleDetails: 'Summarize participation across AI & ML, CSE, Data Science, ISE, and ECE cohorts with mentoring recommendations.',
  },
];

export function ContentGenerator() {
  const [contentType, setContentType] = useState<ContentType>('announcement');
  const [title, setTitle] = useState(CONTENT_TYPES[1].sampleTitle);
  const [audience, setAudience] = useState('Semester 1 Students & Faculty');
  const [tone, setTone] = useState('Academic & Formal');
  const [details, setDetails] = useState(CONTENT_TYPES[1].sampleDetails);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selectType = (t: ContentType) => {
    setContentType(t);
    const meta = CONTENT_TYPES.find((c) => c.id === t);
    if (meta && !generated) {
      setTitle(meta.sampleTitle);
      setDetails(meta.sampleDetails);
    }
  };

  const handleGenerate = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await postJson<{ content: string }>('/api/ai/content', {
        contentType,
        title,
        audience,
        tone,
        details,
      });
      setGenerated(res.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate document.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">AI Content Generator</h1>
        <p className="text-sm text-slate-600 mt-1">
          Draft ready-to-share assignments, campus announcements, printable quiz papers, and institutional reports.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-700 mb-2">Document Type</p>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-md">
              {CONTENT_TYPES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectType(item.id)}
                  className={`px-3 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    contentType === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="cg-title" className="block text-xs font-medium text-slate-700 mb-1.5">
              Title / Subject
            </label>
            <input
              id="cg-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cg-aud" className="block text-xs font-medium text-slate-700 mb-1.5">
                Target Audience
              </label>
              <input
                id="cg-aud"
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
              />
            </div>
            <div>
              <label htmlFor="cg-tone" className="block text-xs font-medium text-slate-700 mb-1.5">
                Tone
              </label>
              <select
                id="cg-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
              >
                <option>Academic & Formal</option>
                <option>Clear & Encouraging</option>
                <option>Executive Briefing</option>
                <option>Concise Notice</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="cg-details" className="block text-xs font-medium text-slate-700 mb-1.5">
              Requirements & Key Details
            </label>
            <textarea
              id="cg-details"
              rows={5}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            />
          </div>

          <button
            type="button"
            disabled={loading || !title.trim()}
            onClick={handleGenerate}
            className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-maroon-800 hover:bg-maroon-900 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
          >
            {loading ? 'Drafting document...' : 'Generate Draft'}
          </button>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 min-h-[420px]">
          {error && (
            <div className="mb-4">
              <ErrorBanner message={error} onRetry={handleGenerate} />
            </div>
          )}

          {loading ? (
            <div className="space-y-4 py-6" aria-busy="true">
              <div className="h-6 w-3/4 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-11/12 bg-slate-100 rounded animate-pulse" />
              <div className="h-28 w-full bg-slate-100 rounded animate-pulse mt-4" />
            </div>
          ) : generated ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">Draft Preview</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `gmu-${contentType}-${Date.now()}.md`,
                        generated,
                        'text/markdown;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>
              <MarkdownView content={generated} />
              <p className="mt-6 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                Review dates, marks, and policy references before distributing to students or faculty.
              </p>
            </div>
          ) : (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-6">
              <p className="text-base font-semibold text-slate-900">No draft generated yet</p>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm">
                Choose a document template, adjust the audience and requirements, and generate a formatted draft.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
