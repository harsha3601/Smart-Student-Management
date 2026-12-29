import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  MessageSquareHeart,
  ShieldAlert,
  Star,
} from 'lucide-react';
import type { PublicUser, UniversityConfig } from '../../../server/erpTypes';
import { erpFetch } from '../api';

export type FeedbackTab = 'feedback' | 'grievance';

interface FeedbackItem {
  id: string;
  userId: string;
  userName?: string;
  type: string;
  title: string;
  description: string;
  meta?: Record<string, string>;
  status: 'Submitted' | 'In Review' | 'Approved' | 'Resolved' | 'Rejected';
  createdAt: string;
  adminNote?: string;
}

interface FeedbackGrievanceViewProps {
  user: PublicUser;
  config: UniversityConfig;
  initialTab?: string;
  embedded?: boolean;
}

const FEEDBACK_CATEGORIES = [
  'Course & Teaching',
  'Campus Infrastructure',
  'Hostel & Mess',
  'Library & Labs',
  'Transport',
  'Examination & ERP',
  'Other',
];

const GRIEVANCE_CATEGORIES = [
  'Academic / Marks',
  'Fee & Scholarship',
  'Hostel / Mess',
  'Exam & Hall Ticket',
  'Facility / Maintenance',
  'Ragging / Safety',
  'Harassment / Conduct',
  'Other',
];

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

const PRIORITY_STYLES: Record<string, string> = {
  Low: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  Medium: 'bg-blue-50 dark:bg-blue-950/60 text-brand-700 dark:text-blue-300',
  High: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300',
  Urgent: 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300',
};

const STATUS_STYLES: Record<string, string> = {
  Submitted: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  'In Review': 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300',
  Approved: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
  Resolved: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
  Rejected: 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300',
};

export function FeedbackGrievanceView({
  user,
  config,
  initialTab,
  embedded = false,
}: FeedbackGrievanceViewProps) {
  const [tab, setTab] = useState<FeedbackTab>(initialTab === 'grievance' ? 'grievance' : 'feedback');
  const [requests, setRequests] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Feedback form state
  const [fbCategory, setFbCategory] = useState(FEEDBACK_CATEGORIES[0]);
  const [fbRating, setFbRating] = useState<number>(4);
  const [fbDepartment, setFbDepartment] = useState('');
  const [fbTitle, setFbTitle] = useState('');
  const [fbDescription, setFbDescription] = useState('');
  const [fbAnonymous, setFbAnonymous] = useState(false);

  // Grievance form state
  const [grCategory, setGrCategory] = useState(GRIEVANCE_CATEGORIES[0]);
  const [grPriority, setGrPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium');
  const [grDepartment, setGrDepartment] = useState('');
  const [grDate, setGrDate] = useState('');
  const [grTitle, setGrTitle] = useState('');
  const [grDescription, setGrDescription] = useState('');
  const [grAnonymous, setGrAnonymous] = useState(false);

  // Admin response note drafts keyed by item id
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialTab === 'feedback' || initialTab === 'grievance') {
      setTab(initialTab);
    }
  }, [initialTab]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await erpFetch<{ requests: FeedbackItem[] }>('/services');
      setRequests(res.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await erpFetch<{ request: FeedbackItem }>('/services/request', {
        method: 'POST',
        body: JSON.stringify({
          type: 'Student Feedback',
          title: fbTitle,
          description: fbDescription,
          meta: {
            category: fbCategory,
            rating: String(fbRating),
            department: fbDepartment.trim() || 'General',
            anonymous: String(fbAnonymous),
          },
        }),
      });
      setFbTitle('');
      setFbDescription('');
      setFbDepartment('');
      setFbRating(4);
      setFbAnonymous(false);
      setNotice(
        `Thank you! Feedback recorded under reference ${res.request.meta?.ticketNo || res.request.id}.`
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await erpFetch<{ request: FeedbackItem }>('/services/request', {
        method: 'POST',
        body: JSON.stringify({
          type: 'Grievance',
          title: grTitle,
          description: grDescription,
          meta: {
            category: grCategory,
            priority: grPriority,
            department: grDepartment.trim() || 'Grievance Cell',
            incidentDate: grDate || new Date().toISOString().slice(0, 10),
            anonymous: String(grAnonymous),
          },
        }),
      });
      setGrTitle('');
      setGrDescription('');
      setGrDepartment('');
      setGrDate('');
      setGrPriority('Medium');
      setGrAnonymous(false);
      setNotice(
        `Grievance filed successfully. Track it with ticket ${res.request.meta?.ticketNo || res.request.id}.`
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to file grievance.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateItemStatus = async (
    id: string,
    status: FeedbackItem['status'],
    fallbackNote: string
  ) => {
    setError(null);
    setNotice(null);
    try {
      await erpFetch(`/services/request/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          adminNote: noteDrafts[id]?.trim() || fallbackNote,
        }),
      });
      setNoteDrafts((prev) => ({ ...prev, [id]: '' }));
      setNotice(`Marked as ${status}.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const feedbackList = requests.filter((r) => r.type === 'Student Feedback');
  const grievanceList = requests.filter((r) => r.type === 'Grievance');
  const openGrievances = grievanceList.filter(
    (g) => g.status === 'Submitted' || g.status === 'In Review'
  ).length;
  const avgRating = feedbackList.length
    ? (
        feedbackList.reduce((sum, f) => sum + (Number(f.meta?.rating) || 0), 0) /
        feedbackList.length
      ).toFixed(1)
    : '—';

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Feedback & Grievance</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Share campus suggestions or raise confidential grievances directly with {config.name}.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              Avg Rating: <strong>{avgRating}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              Open Grievances: <strong>{openGrievances}</strong>
            </span>
          </div>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-full sm:w-auto">
        <button
          type="button"
          onClick={() => {
            setTab('feedback');
            setNotice(null);
            setError(null);
          }}
          className={`flex-1 sm:flex-none min-h-[42px] px-4 inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
            tab === 'feedback'
              ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <MessageSquareHeart className="w-4 h-4 shrink-0" />
          Feedback ({feedbackList.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('grievance');
            setNotice(null);
            setError(null);
          }}
          className={`flex-1 sm:flex-none min-h-[42px] px-4 inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
            tab === 'grievance'
              ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          Grievance ({grievanceList.length})
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 text-sm rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 p-3.5 text-sm rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* FEEDBACK TAB */}
      {tab === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={submitFeedback}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold">Submit Feedback</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Rate courses, labs, hostel, transport, or campus services.
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Overall Rating
              </span>
              <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    aria-label={`Rate ${num} out of 5`}
                    onClick={() => setFbRating(num)}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      num <= fbRating
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-500'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    <Star className="w-5 h-5" fill={num <= fbRating ? 'currentColor' : 'none'} />
                  </button>
                ))}
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 ml-1">
                  {RATING_LABELS[fbRating]}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="block mb-1">Category</span>
                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {FEEDBACK_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="block mb-1">Subject / Area (optional)</span>
                <input
                  placeholder="e.g. CS301 or Hostel Block B"
                  value={fbDepartment}
                  onChange={(e) => setFbDepartment(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="block mb-1">Summary Headline</span>
              <input
                required
                maxLength={120}
                placeholder="Brief title for your feedback"
                value={fbTitle}
                onChange={(e) => setFbTitle(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="block mb-1">Details & Suggestions</span>
              <textarea
                required
                rows={4}
                maxLength={800}
                placeholder="Share what worked well or what could be improved..."
                value={fbDescription}
                onChange={(e) => setFbDescription(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={fbAnonymous}
                onChange={(e) => setFbAnonymous(e.target.checked)}
                className="w-4 h-4 accent-brand-700"
              />
              <EyeOff className="w-3.5 h-3.5 shrink-0 text-slate-500" />
              Hide my name from the reviewer view (anonymous feedback)
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold">
              {user.role === 'admin' ? 'All Submitted Feedback' : 'My Feedback History'} (
              {feedbackList.length})
            </h2>

            {loading ? (
              <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ) : feedbackList.length === 0 ? (
              <p className="text-sm text-slate-500 py-10 text-center">
                No feedback entries submitted yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {feedbackList.map((item) => {
                  const rating = Number(item.meta?.rating) || 0;
                  return (
                    <article key={item.id} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                            <span>{item.meta?.ticketNo || item.id}</span>
                            <span>·</span>
                            <span>{item.meta?.category || 'General'}</span>
                            <span>·</span>
                            <span>{item.createdAt}</span>
                            {user.role === 'admin' && item.userName && (
                              <>
                                <span>·</span>
                                <span className="font-sans font-medium text-slate-700 dark:text-slate-300">
                                  {item.userName}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="text-sm font-semibold mt-1">{item.title}</h3>
                        </div>
                        <span
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg shrink-0 ${
                            STATUS_STYLES[item.status] || STATUS_STYLES.Submitted
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      {rating > 0 && (
                        <div className="flex items-center gap-1 text-amber-500" aria-label={`Rated ${rating} out of 5`}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className="w-3.5 h-3.5"
                              fill={n <= rating ? 'currentColor' : 'none'}
                            />
                          ))}
                          <span className="text-xs text-slate-500 ml-1">{RATING_LABELS[rating]}</span>
                        </div>
                      )}

                      <p className="text-xs text-slate-600 dark:text-slate-400">{item.description}</p>

                      {item.adminNote && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 rounded-xl">
                          <strong>Response:</strong> {item.adminNote}
                        </p>
                      )}

                      {user.role === 'admin' && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            placeholder="Write action or response note..."
                            value={noteDrafts[item.id] || ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            className="flex-1 min-h-[38px] px-3 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateItemStatus(item.id, 'In Review', 'Under review by the team.')
                              }
                              className="min-h-[38px] px-3 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                            >
                              In Review
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateItemStatus(item.id, 'Resolved', 'Thank you. Action completed.')
                              }
                              className="min-h-[38px] px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                            >
                              Resolve
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* GRIEVANCE TAB */}
      {tab === 'grievance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={submitGrievance}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold">File a Grievance</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Escalated directly to the Grievance Redressal Cell with a tracking ticket.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="block mb-1">Grievance Category</span>
                <select
                  value={grCategory}
                  onChange={(e) => setGrCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {GRIEVANCE_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="block mb-1">Priority Level</span>
                <select
                  value={grPriority}
                  onChange={(e) =>
                    setGrPriority(e.target.value as 'Low' | 'Medium' | 'High' | 'Urgent')
                  }
                  className="w-full min-h-[44px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="block mb-1">Dept. / Office Involved</span>
                <input
                  placeholder="e.g. Exam Cell / Block B"
                  value={grDepartment}
                  onChange={(e) => setGrDepartment(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>

              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="block mb-1">Incident Date (optional)</span>
                <input
                  type="date"
                  value={grDate}
                  onChange={(e) => setGrDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="block mb-1">Subject</span>
              <input
                required
                maxLength={120}
                placeholder="Short summary of the issue"
                value={grTitle}
                onChange={(e) => setGrTitle(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="block mb-1">Detailed Description</span>
              <textarea
                required
                rows={4}
                maxLength={800}
                placeholder="Describe what happened, location, and expected resolution..."
                value={grDescription}
                onChange={(e) => setGrDescription(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={grAnonymous}
                onChange={(e) => setGrAnonymous(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-brand-700 shrink-0"
              />
              <span>
                <strong>Submit confidentially / anonymously</strong> — your name and ID will be hidden
                from reviewers while you can still track status updates here.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
            >
              {submitting ? 'Filing...' : 'File Grievance'}
            </button>

            <p className="text-[11px] text-slate-500">
              Urgent safety helpline: <span className="font-mono">{config.helplinePhone}</span> ·{' '}
              {config.helplineEmail}
            </p>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold">
              {user.role === 'admin' ? 'All Grievance Cases' : 'Grievance Tracker'} (
              {grievanceList.length})
            </h2>

            {loading ? (
              <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ) : grievanceList.length === 0 ? (
              <p className="text-sm text-slate-500 py-10 text-center">
                No grievances filed yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {grievanceList.map((item) => {
                  const priority = item.meta?.priority || 'Medium';
                  return (
                    <article key={item.id} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                            <span className="font-semibold text-brand-700 dark:text-blue-400">
                              {item.meta?.ticketNo || item.id}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md font-sans text-[11px] font-semibold ${
                                PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium
                              }`}
                            >
                              {priority}
                            </span>
                            <span>{item.meta?.category || 'General'}</span>
                            <span>·</span>
                            <span>{item.createdAt}</span>
                            {user.role === 'admin' && item.userName && (
                              <>
                                <span>·</span>
                                <span className="font-sans font-medium text-slate-700 dark:text-slate-300">
                                  {item.userName}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="text-sm font-semibold mt-1">{item.title}</h3>
                          {item.meta?.department && (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Office: {item.meta.department}
                              {item.meta.incidentDate ? ` · Incident: ${item.meta.incidentDate}` : ''}
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg shrink-0 ${
                            STATUS_STYLES[item.status] || STATUS_STYLES.Submitted
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400">{item.description}</p>

                      {item.adminNote && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 rounded-xl">
                          <strong>Cell Update:</strong> {item.adminNote}
                        </p>
                      )}

                      {user.role === 'admin' && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            placeholder="Write investigation update or resolution note..."
                            value={noteDrafts[item.id] || ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            className="flex-1 min-h-[38px] px-3 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateItemStatus(
                                  item.id,
                                  'In Review',
                                  'Assigned to Grievance Redressal Cell.'
                                )
                              }
                              className="min-h-[38px] px-3 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                            >
                              In Review
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateItemStatus(item.id, 'Resolved', 'Issue investigated and resolved.')
                              }
                              className="min-h-[38px] px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateItemStatus(item.id, 'Rejected', 'Closed after review.')
                              }
                              className="min-h-[38px] px-3 text-xs font-semibold text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 rounded-lg cursor-pointer"
                            >
                              Close
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
