import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileUp,
  Plus,
  Printer,
  Send,
} from 'lucide-react';
import type { PublicUser, UniversityConfig } from '../../../server/erpTypes';
import { erpFetch, escapeHtml, printHtmlFile } from '../api';

type AcademicTab = 'courses' | 'timetable' | 'marks' | 'exams' | 'quizzes' | 'assignments' | 'queries';

interface AcademicsViewProps {
  user: PublicUser;
  config: UniversityConfig;
  initialTab?: string;
}

interface AcademicsPayload {
  departments: Array<{ id: string; code: string; name: string; hodName: string; block: string }>;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
    credits: number;
    type: string;
    facultyName: string;
    syllabusUnits: string[];
    materials: Array<{ id: string; title: string; type: string; uploadedAt: string; summary: string }>;
  }>;
  timetable: Array<{
    id: string;
    day: string;
    startTime: string;
    endTime: string;
    subjectCode: string;
    subjectName: string;
    facultyName: string;
    room: string;
    sessionType: string;
    note?: string;
  }>;
  marks: Array<{
    id: string;
    studentId: string;
    studentName: string;
    universityId: string;
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    semester: number;
    credits: number;
    internal1: number;
    internal2: number;
    assignment: number;
    semesterExam: number;
    total: number;
    grade: string;
    gradePoints: number;
  }>;
  sgpa: number;
  cgpa: number;
  exams: Array<{
    id: string;
    subjectCode: string;
    subjectName: string;
    examType: string;
    date: string;
    time: string;
    room: string;
    maxMarks: number;
    instructions: string;
  }>;
  quizzes: Array<{
    id: string;
    title: string;
    subjectId: string;
    subjectCode: string;
    durationMinutes: number;
    dueDate: string;
    questions: Array<{ id: string; type: string; prompt: string; options: string[]; correctIndex?: number }>;
    attempt?: { score: number; total: number; submittedAt: string };
  }>;
  assignments: Array<{
    id: string;
    title: string;
    subjectId: string;
    subjectCode: string;
    facultyName: string;
    description: string;
    dueDate: string;
    maxMarks: number;
    attachmentName?: string;
    mySubmission?: { fileName: string; status: string; marksAwarded?: number; feedback?: string; submittedAt: string };
    submissions: Array<{
      id: string;
      studentName: string;
      universityId: string;
      fileName: string;
      notes: string;
      status: string;
      marksAwarded?: number;
      feedback?: string;
    }>;
  }>;
  queries: Array<{
    id: string;
    subjectCode: string;
    studentName: string;
    facultyName: string;
    question: string;
    reply?: string;
    status: string;
    createdAt: string;
  }>;
  calendar: Array<{ id: string; date: string; title: string; type: string }>;
  students: Array<{ id: string; name: string; universityId: string }>;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function AcademicsView({ user, config, initialTab }: AcademicsViewProps) {
  const [tab, setTab] = useState<AcademicTab>(
    (['courses', 'timetable', 'marks', 'exams', 'quizzes', 'assignments', 'queries'].includes(initialTab || '')
      ? initialTab
      : 'courses') as AcademicTab
  );
  const [data, setData] = useState<AcademicsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Timetable day selector
  const [selectedDay, setSelectedDay] = useState('Monday');
  const [ttMode, setTtMode] = useState<'daily' | 'weekly'>('daily');

  // Active timed quiz
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [quizResult, setQuizResult] = useState<{ score: number; total: number } | null>(null);

  // Assignment upload
  const [uploadAsgId, setUploadAsgId] = useState<string | null>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');

  // Faculty creation forms
  const [newAsg, setNewAsg] = useState({ subjectId: 'sub-ds', title: '', dueDate: '2027-01-14', maxMarks: 10, description: '' });
  const [newMat, setNewMat] = useState({ subjectId: 'sub-ds', title: '', type: 'PDF' as 'PDF' | 'Slides' | 'Notes', summary: '' });
  const [markForm, setMarkForm] = useState({ studentId: 'usr-stu-1', subjectId: 'sub-ds', internal1: 17, internal2: 18, assignment: 9, semesterExam: 40 });
  const [revalSubject, setRevalSubject] = useState('');
  const [revalReason, setRevalReason] = useState('');
  const [newQuery, setNewQuery] = useState({ subjectId: 'sub-ds', question: '' });
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { marks: number; feedback: string }>>({});

  useEffect(() => {
    if (
      initialTab &&
      ['courses', 'timetable', 'marks', 'exams', 'quizzes', 'assignments', 'queries'].includes(initialTab)
    ) {
      setTab(initialTab as AcademicTab);
    }
  }, [initialTab]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await erpFetch<AcademicsPayload>('/academics/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load academic records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Quiz countdown timer
  useEffect(() => {
    if (!activeQuizId || quizResult || timeLeft <= 0) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [activeQuizId, quizResult, timeLeft]);

  const startQuiz = (q: AcademicsPayload['quizzes'][number]) => {
    setActiveQuizId(q.id);
    setQuizAnswers(new Array(q.questions.length).fill(-1));
    setTimeLeft(q.durationMinutes * 60);
    setQuizResult(null);
    setError(null);
  };

  const submitQuiz = async () => {
    if (!activeQuizId) return;
    try {
      const res = await erpFetch<{ attempt: { score: number; total: number } }>(
        `/quizzes/${activeQuizId}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ answers: quizAnswers }),
        }
      );
      setQuizResult({ score: res.attempt.score, total: res.attempt.total });
      setNotice(`Quiz submitted! You scored ${res.attempt.score} / ${res.attempt.total}.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz submission failed.');
    }
  };

  const submitAssignment = async (assignmentId: string) => {
    if (!uploadFileName.trim()) {
      setError('Please choose a file or enter the document name.');
      return;
    }
    try {
      await erpFetch(`/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ fileName: uploadFileName, fileType: 'application/pdf', notes: uploadNotes }),
      });
      setUploadAsgId(null);
      setUploadFileName('');
      setUploadNotes('');
      setNotice('Assignment uploaded successfully.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await erpFetch('/assignments', { method: 'POST', body: JSON.stringify(newAsg) });
      setNewAsg({ ...newAsg, title: '', description: '' });
      setNotice('Assignment created and students notified.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create assignment.');
    }
  };

  const uploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await erpFetch('/academics/materials', { method: 'POST', body: JSON.stringify(newMat) });
      setNewMat({ ...newMat, title: '', summary: '' });
      setNotice('Study material added to subject syllabus.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add study material.');
    }
  };

  const saveMark = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await erpFetch('/academics/marks', { method: 'POST', body: JSON.stringify(markForm) });
      setNotice('Marks saved and grade recalculated.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update marks.');
    }
  };

  const submitRevaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await erpFetch('/services/request', {
        method: 'POST',
        body: JSON.stringify({
          type: 'Revaluation',
          title: `Revaluation: ${revalSubject}`,
          description: revalReason,
        }),
      });
      setRevalSubject('');
      setRevalReason('');
      setNotice('Revaluation application submitted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit revaluation.');
    }
  };

  const downloadHallTicket = () => {
    if (!data) return;
    const rows = data.exams
      .filter((e) => e.examType !== 'Supplementary')
      .map(
        (e) =>
          `<tr><td style="padding:8px;border:1px solid #cbd5e1">${escapeHtml(e.date)}</td><td style="padding:8px;border:1px solid #cbd5e1">${escapeHtml(e.time)}</td><td style="padding:8px;border:1px solid #cbd5e1">${escapeHtml(e.subjectCode)}</td><td style="padding:8px;border:1px solid #cbd5e1">${escapeHtml(e.subjectName)}</td><td style="padding:8px;border:1px solid #cbd5e1">${escapeHtml(e.room)}</td></tr>`
      )
      .join('');
    printHtmlFile(
      `hall-ticket-${user.universityId.replace(/[^a-zA-Z0-9_-]/g, '')}.html`,
      `<!doctype html><html><head><meta charset="utf-8"><title>Hall Ticket — ${escapeHtml(user.universityId)}</title></head><body style="font-family:system-ui,sans-serif;padding:32px;color:#0f172a">
      <h1 style="margin:0;color:#1d4ed8">${escapeHtml(config.name)}</h1><p style="margin:4px 0 20px">${escapeHtml(config.academicYear)} — Official Examination Hall Ticket</p>
      <p><strong>Student:</strong> ${escapeHtml(user.name)} | <strong>ID:</strong> ${escapeHtml(user.universityId)} | <strong>Seat No:</strong> ${escapeHtml(user.seatNumber || 'MU-2026-041')} | <strong>Center:</strong> ${escapeHtml(user.examCenter || 'Block A')}</p>
      <table style="border-collapse:collapse;width:100%;margin-top:16px"><thead><tr style="background:#f1f5f9"><th style="padding:8px;border:1px solid #cbd5e1;text-align:left">Date</th><th style="padding:8px;border:1px solid #cbd5e1;text-align:left">Time</th><th style="padding:8px;border:1px solid #cbd5e1;text-align:left">Code</th><th style="padding:8px;border:1px solid #cbd5e1;text-align:left">Subject</th><th style="padding:8px;border:1px solid #cbd5e1;text-align:left">Room</th></tr></thead><tbody>${rows}</tbody></table>
      </body></html>`
    );
  };

  if (loading || !data) {
    return <div className="h-56 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />;
  }

  const tabs: Array<{ id: AcademicTab; label: string }> = [
    { id: 'courses', label: 'Courses' },
    { id: 'timetable', label: 'Timetable' },
    { id: 'marks', label: 'Marks & GPA' },
    { id: 'exams', label: 'Exams & Ticket' },
    { id: 'quizzes', label: 'Quizzes' },
    { id: 'assignments', label: 'Assignments' },
    { id: 'queries', label: 'Q&A' },
  ];

  const activeQuiz = data.quizzes.find((q) => q.id === activeQuizId);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Academics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {config.academicYear} · Courses, timetable, marks, exams, timed quizzes, and assignments.
        </p>
      </div>

      {/* Horizontal sub-tab strip */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setError(null);
              setNotice(null);
            }}
            className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3.5 text-sm rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 p-3.5 text-sm rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* COURSES & SYLLABUS */}
      {tab === 'courses' && (
        <div className="space-y-5">
          {user.role !== 'student' && (
            <form
              onSubmit={uploadMaterial}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h2 className="text-sm font-semibold">Upload Study Material</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={newMat.subjectId}
                  onChange={(e) => setNewMat({ ...newMat, subjectId: e.target.value })}
                  className="min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {data.subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Material Title"
                  value={newMat.title}
                  onChange={(e) => setNewMat({ ...newMat, title: e.target.value })}
                  className="min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <select
                  value={newMat.type}
                  onChange={(e) => setNewMat({ ...newMat, type: e.target.value as typeof newMat.type })}
                  className="min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option>PDF</option>
                  <option>Slides</option>
                  <option>Notes</option>
                </select>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  placeholder="Short summary of topic coverage"
                  value={newMat.summary}
                  onChange={(e) => setNewMat({ ...newMat, summary: e.target.value })}
                  className="flex-1 min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-5 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer shrink-0"
                >
                  Publish Material
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.subjects.map((sub) => (
              <article
                key={sub.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-brand-700 dark:text-blue-400">
                      {sub.code} · {sub.type} · {sub.credits} Credits
                    </p>
                    <h2 className="text-base font-semibold mt-0.5">{sub.name}</h2>
                    <p className="text-xs text-slate-500">{sub.facultyName}</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Syllabus</p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {sub.syllabusUnits.map((u) => (
                      <li key={u}>• {u}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Study Materials</p>
                  {sub.materials.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{m.title}</p>
                        <p className="text-slate-500">{m.type} · {m.uploadedAt}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          printHtmlFile(
                            `${sub.code.replace(/[^a-zA-Z0-9_-]/g, '')}-${m.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`,
                            `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(m.title)}</title></head><body style="font-family:system-ui;padding:32px"><h1>${escapeHtml(m.title)}</h1><p><strong>${escapeHtml(sub.code)} — ${escapeHtml(sub.name)}</strong></p><p>${escapeHtml(m.summary)}</p></body></html>`
                          )
                        }
                        className="inline-flex items-center gap-1 text-brand-700 dark:text-blue-400 font-medium shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Save
                      </button>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="text-base font-semibold mb-3">Academic Calendar</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {data.calendar.map((ev) => (
                <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{ev.title}</p>
                    <p className="text-xs text-slate-500">{ev.type}</p>
                  </div>
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-400 shrink-0">{ev.date}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TIMETABLE */}
      {tab === 'timetable' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setTtMode('daily')}
                className={`min-h-[36px] px-3.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  ttMode === 'daily' ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Daily View
              </button>
              <button
                type="button"
                onClick={() => setTtMode('weekly')}
                className={`min-h-[36px] px-3.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  ttMode === 'weekly' ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Weekly Grid
              </button>
            </div>
          </div>

          {ttMode === 'daily' ? (
            <div className="space-y-4">
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`min-h-[42px] px-4 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                      selectedDay === day
                        ? 'bg-brand-700 border-brand-700 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {data.timetable
                  .filter((t) => t.day === selectedDay)
                  .map((slot) => (
                    <div
                      key={slot.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs font-mono font-semibold text-brand-700 dark:text-blue-400">
                          {slot.startTime} – {slot.endTime} · {slot.sessionType}
                        </p>
                        <h3 className="text-sm font-semibold mt-0.5">{slot.subjectName}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{slot.subjectCode}</span> · {slot.facultyName} · Room {slot.room}
                        </p>
                        {slot.note && (
                          <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">Update: {slot.note}</p>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {DAYS.map((day) => (
                <div
                  key={day}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5"
                >
                  <h3 className="text-sm font-bold text-brand-700 dark:text-blue-400">{day}</h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {data.timetable
                      .filter((t) => t.day === day)
                      .map((slot) => (
                        <div key={slot.id} className="py-2">
                          <p className="font-mono text-slate-500">
                            {slot.startTime}–{slot.endTime} · {slot.room}
                          </p>
                          <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                            {slot.subjectCode} {slot.subjectName}
                          </p>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MARKS & GRADE CARD */}
      {tab === 'marks' && (
        <div className="space-y-5">
          {user.role === 'student' && (
            <section className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="bg-brand-700 text-white rounded-2xl p-5">
                <p className="text-xs text-blue-100">Current SGPA (Sem {user.semester})</p>
                <p className="text-3xl font-bold font-mono tabular-nums mt-1">{data.sgpa.toFixed(2)}</p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <p className="text-xs text-slate-500">Cumulative CGPA</p>
                <p className="text-3xl font-bold font-mono tabular-nums mt-1">{data.cgpa.toFixed(2)}</p>
              </div>
              <div className="col-span-2 sm:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Grade Card
                </button>
              </div>
            </section>
          )}

          {user.role !== 'student' && (
            <form
              onSubmit={saveMark}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h2 className="text-sm font-semibold">Enter / Update Student Marks</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={markForm.studentId}
                  onChange={(e) => setMarkForm({ ...markForm, studentId: e.target.value })}
                  className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {data.students.map((s) => (
                    <option key={s.id} value={s.id}>{s.universityId} — {s.name}</option>
                  ))}
                </select>
                <select
                  value={markForm.subjectId}
                  onChange={(e) => setMarkForm({ ...markForm, subjectId: e.target.value })}
                  className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {data.subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <label className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="block mb-1">IA 1 (/20)</span>
                  <input type="number" min={0} max={20} value={markForm.internal1} onChange={(e) => setMarkForm({ ...markForm, internal1: Number(e.target.value) })} className="w-full min-h-[40px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </label>
                <label className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="block mb-1">IA 2 (/20)</span>
                  <input type="number" min={0} max={20} value={markForm.internal2} onChange={(e) => setMarkForm({ ...markForm, internal2: Number(e.target.value) })} className="w-full min-h-[40px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </label>
                <label className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="block mb-1">Assign (/10)</span>
                  <input type="number" min={0} max={10} value={markForm.assignment} onChange={(e) => setMarkForm({ ...markForm, assignment: Number(e.target.value) })} className="w-full min-h-[40px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </label>
                <label className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="block mb-1">Exam (/50)</span>
                  <input type="number" min={0} max={50} value={markForm.semesterExam} onChange={(e) => setMarkForm({ ...markForm, semesterExam: Number(e.target.value) })} className="w-full min-h-[40px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </label>
                <div className="flex items-end col-span-2 sm:col-span-1">
                  <button type="submit" className="w-full min-h-[40px] text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer">
                    Save Marks
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden print-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Sem</th>
                    {user.role !== 'student' && <th className="px-4 py-3">Student</th>}
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3 text-right">IA1</th>
                    <th className="px-4 py-3 text-right">IA2</th>
                    <th className="px-4 py-3 text-right">Asg</th>
                    <th className="px-4 py-3 text-right">Sem</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.marks.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3 font-mono text-xs">{m.semester}</td>
                      {user.role !== 'student' && (
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="font-medium">{m.studentName}</span>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs text-slate-500 mr-2">{m.subjectCode}</span>
                        {m.subjectName}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{m.internal1}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{m.internal2}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{m.assignment}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{m.semesterExam}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{m.total}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-brand-700 dark:text-blue-400">{m.grade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* EXAMS & HALL TICKET */}
      {tab === 'exams' && (
        <div className="space-y-5">
          <section className="bg-brand-700 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs text-blue-100">Examination Hall Ticket · {config.academicYear}</p>
              <p className="text-lg font-bold font-mono mt-1">
                Seat: {user.seatNumber || 'MU-2026-3A-041'}
              </p>
              <p className="text-xs text-blue-100 mt-0.5">
                Center: {user.examCenter || 'Academic Block A — Hall 204'}
              </p>
            </div>
            <button
              type="button"
              onClick={downloadHallTicket}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-brand-900 bg-white hover:bg-blue-50 rounded-xl cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              Download Hall Ticket
            </button>
          </section>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
            {data.exams.map((ex) => (
              <div key={ex.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-brand-700 dark:text-blue-400">
                    {ex.examType} · {ex.subjectCode} · Max {ex.maxMarks} marks
                  </p>
                  <h3 className="text-sm font-semibold mt-0.5">{ex.subjectName}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{ex.instructions}</p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs font-mono font-semibold">{ex.date}</p>
                  <p className="text-xs text-slate-500">{ex.time}</p>
                  <p className="text-xs text-slate-500">{ex.room}</p>
                </div>
              </div>
            ))}
          </div>

          {user.role === 'student' && (
            <form
              onSubmit={submitRevaluation}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h2 className="text-base font-semibold">Apply for Revaluation</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  required
                  value={revalSubject}
                  onChange={(e) => setRevalSubject(e.target.value)}
                  className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">Select subject...</option>
                  {data.subjects.map((s) => (
                    <option key={s.id} value={`${s.code} — ${s.name}`}>{s.code} — {s.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Justification / paper code note"
                  value={revalReason}
                  onChange={(e) => setRevalReason(e.target.value)}
                  className="sm:col-span-2 min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] px-5 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer"
              >
                Submit Revaluation Application
              </button>
            </form>
          )}
        </div>
      )}

      {/* QUIZZES */}
      {tab === 'quizzes' && (
        <div className="space-y-4">
          {activeQuiz ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs font-mono text-brand-700 dark:text-blue-400">{activeQuiz.subjectCode}</p>
                  <h2 className="text-lg font-bold">{activeQuiz.title}</h2>
                </div>
                <div className="flex items-center gap-2 font-mono text-sm font-bold text-amber-700 dark:text-amber-400">
                  <Clock className="w-4 h-4" />
                  {timeLeft > 0
                    ? `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}`
                    : 'Time Expired'}
                </div>
              </div>

              {quizResult ? (
                <div className="text-center py-6 space-y-3">
                  <p className="text-3xl font-bold font-mono text-brand-700 dark:text-blue-400">
                    {quizResult.score} / {quizResult.total}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Automatically evaluated and recorded to your academic profile.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveQuizId(null)}
                    className="min-h-[42px] px-5 text-xs font-semibold text-white bg-brand-700 rounded-xl cursor-pointer"
                  >
                    Back to Quizzes
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {activeQuiz.questions.map((q, qIdx) => (
                    <div key={q.id} className="space-y-2.5">
                      <p className="text-sm font-medium">
                        <span className="font-mono text-slate-400 mr-2">{qIdx + 1}.</span>
                        {q.prompt}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oIdx) => (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() =>
                              setQuizAnswers((prev) => {
                                const next = [...prev];
                                next[qIdx] = oIdx;
                                return next;
                              })
                            }
                            className={`text-left min-h-[44px] px-3.5 py-2 text-sm rounded-xl border transition-colors cursor-pointer ${
                              quizAnswers[qIdx] === oIdx
                                ? 'bg-brand-50 dark:bg-blue-950 border-brand-600 text-brand-900 dark:text-blue-200 font-medium'
                                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={submitQuiz}
                      className="min-h-[44px] px-6 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer"
                    >
                      Submit Quiz
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveQuizId(null)}
                      className="min-h-[44px] px-4 text-sm font-medium border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.quizzes.map((q) => (
                <div
                  key={q.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="text-xs font-mono text-brand-700 dark:text-blue-400">
                      {q.subjectCode} · {q.durationMinutes} mins · {q.questions.length} questions
                    </p>
                    <h3 className="text-base font-semibold mt-1">{q.title}</h3>
                    <p className="text-xs text-slate-500 mt-1 font-mono">Due {q.dueDate}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {q.attempt ? (
                      <p className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        Completed: {q.attempt.score}/{q.attempt.total}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500">Not attempted</p>
                    )}
                    <button
                      type="button"
                      onClick={() => startQuiz(q)}
                      className="min-h-[40px] px-4 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer"
                    >
                      {q.attempt ? 'Retake Quiz' : 'Start Quiz'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ASSIGNMENTS */}
      {tab === 'assignments' && (
        <div className="space-y-4">
          {user.role !== 'student' && (
            <form
              onSubmit={createAssignment}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-brand-700" /> Create Assignment
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select
                  value={newAsg.subjectId}
                  onChange={(e) => setNewAsg({ ...newAsg, subjectId: e.target.value })}
                  className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {data.subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Assignment Title"
                  value={newAsg.title}
                  onChange={(e) => setNewAsg({ ...newAsg, title: e.target.value })}
                  className="sm:col-span-2 min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <input
                  type="date"
                  required
                  value={newAsg.dueDate}
                  onChange={(e) => setNewAsg({ ...newAsg, dueDate: e.target.value })}
                  className="min-h-[42px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  placeholder="Instructions and attachment expectations"
                  value={newAsg.description}
                  onChange={(e) => setNewAsg({ ...newAsg, description: e.target.value })}
                  className="flex-1 min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-5 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer shrink-0"
                >
                  Post Assignment
                </button>
              </div>
            </form>
          )}

          {data.assignments.map((asg) => (
            <article
              key={asg.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-brand-700 dark:text-blue-400">
                    {asg.subjectCode} · Due {asg.dueDate} · {asg.maxMarks} marks
                  </p>
                  <h3 className="text-base font-semibold mt-0.5">{asg.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{asg.description}</p>
                </div>
                {user.role === 'student' && (
                  <button
                    type="button"
                    onClick={() => setUploadAsgId(uploadAsgId === asg.id ? null : asg.id)}
                    className="min-h-[40px] px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl shrink-0 cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    {asg.mySubmission ? 'Re-upload' : 'Submit Work'}
                  </button>
                )}
              </div>

              {user.role === 'student' && asg.mySubmission && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
                  <p className="font-semibold">
                    Status: {asg.mySubmission.status} · <span className="font-mono">{asg.mySubmission.fileName}</span>
                  </p>
                  {asg.mySubmission.marksAwarded !== undefined && (
                    <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                      Score: {asg.mySubmission.marksAwarded}/{asg.maxMarks} — {asg.mySubmission.feedback}
                    </p>
                  )}
                </div>
              )}

              {uploadAsgId === asg.id && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.doc,.docx"
                    onChange={(e) => setUploadFileName(e.target.files?.[0]?.name || '')}
                    className="block w-full text-xs text-slate-600 dark:text-slate-300"
                  />
                  <input
                    placeholder="Or enter document filename (e.g. Lab3_Solution.pdf)"
                    value={uploadFileName}
                    onChange={(e) => setUploadFileName(e.target.value)}
                    className="w-full min-h-[40px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <input
                    placeholder="Optional submission note for faculty"
                    value={uploadNotes}
                    onChange={(e) => setUploadNotes(e.target.value)}
                    className="w-full min-h-[40px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => submitAssignment(asg.id)}
                    className="min-h-[40px] px-4 text-xs font-semibold text-white bg-brand-700 rounded-xl cursor-pointer"
                  >
                    Confirm Upload
                  </button>
                </div>
              )}

              {user.role !== 'student' && asg.submissions.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Submissions ({asg.submissions.length})
                  </p>
                  {asg.submissions.map((sub) => {
                    const draft = gradeDrafts[sub.id] ?? { marks: sub.marksAwarded ?? asg.maxMarks - 1, feedback: sub.feedback ?? 'Well structured.' };
                    return (
                      <div key={sub.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center gap-2 justify-between text-xs">
                        <div>
                          <p className="font-semibold">{sub.studentName} · <span className="font-mono">{sub.fileName}</span></p>
                          <p className="text-slate-500">{sub.status} {sub.marksAwarded !== undefined ? `· Graded ${sub.marksAwarded}/${asg.maxMarks}` : ''}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={asg.maxMarks}
                            value={draft.marks}
                            onChange={(e) => setGradeDrafts({ ...gradeDrafts, [sub.id]: { ...draft, marks: Number(e.target.value) } })}
                            className="w-16 min-h-[36px] px-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await erpFetch(`/submissions/${sub.id}/grade`, {
                                method: 'POST',
                                body: JSON.stringify({ marksAwarded: draft.marks, feedback: draft.feedback }),
                              });
                              setNotice(`Graded ${sub.studentName}'s submission.`);
                              load();
                            }}
                            className="min-h-[36px] px-3 font-semibold text-white bg-brand-700 rounded-lg cursor-pointer"
                          >
                            Grade
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* STUDENT–FACULTY Q&A */}
      {tab === 'queries' && (
        <div className="space-y-4">
          {user.role === 'student' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await erpFetch('/queries', { method: 'POST', body: JSON.stringify(newQuery) });
                setNewQuery({ ...newQuery, question: '' });
                setNotice('Query sent to your subject faculty.');
                load();
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h2 className="text-sm font-semibold">Ask Faculty a Question</h2>
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={newQuery.subjectId}
                  onChange={(e) => setNewQuery({ ...newQuery, subjectId: e.target.value })}
                  className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {data.subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Write your academic doubt..."
                  value={newQuery.question}
                  onChange={(e) => setNewQuery({ ...newQuery, question: e.target.value })}
                  className="flex-1 min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-brand-700 rounded-xl cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {data.queries.map((q) => (
              <div
                key={q.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2.5"
              >
                <p className="text-xs font-mono text-slate-500">
                  {q.subjectCode} · {q.createdAt} · {q.status}
                  {user.role !== 'student' ? ` · From ${q.studentName}` : ''}
                </p>
                <p className="text-sm font-medium">{q.question}</p>
                {q.reply ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-blue-50 dark:bg-blue-950/40 p-3 rounded-xl">
                    <strong>{q.facultyName}:</strong> {q.reply}
                  </p>
                ) : user.role !== 'student' ? (
                  <div className="flex gap-2">
                    <input
                      placeholder="Write reply..."
                      value={replyDrafts[q.id] || ''}
                      onChange={(e) => setReplyDrafts({ ...replyDrafts, [q.id]: e.target.value })}
                      className="flex-1 min-h-[40px] px-3 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await erpFetch(`/queries/${q.id}/reply`, {
                          method: 'POST',
                          body: JSON.stringify({ reply: replyDrafts[q.id] || '' }),
                        });
                        setNotice('Reply sent.');
                        load();
                      }}
                      className="min-h-[40px] px-4 text-xs font-semibold text-white bg-brand-700 rounded-xl cursor-pointer"
                    >
                      Reply
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Awaiting faculty response.</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
