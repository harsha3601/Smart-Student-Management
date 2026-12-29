import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Megaphone, Send } from 'lucide-react';
import type { PublicUser } from '../../../server/erpTypes';
import { erpFetch } from '../api';

interface AttendanceViewProps {
  user: PublicUser;
}

interface StudentAttendanceData {
  overallPct: number;
  minAttendancePct: number;
  bySubject: Array<{
    subjectId: string;
    code: string;
    name: string;
    total: number;
    present: number;
    late: number;
    absent: number;
    pct: number;
    shortage: boolean;
  }>;
  monthly: Array<{ month: string; present: number; total: number; pct: number }>;
  history: Array<{
    id: string;
    date: string;
    subjectCode: string;
    subjectName: string;
    status: 'present' | 'absent' | 'late';
    remark?: string;
  }>;
  requests: Array<{
    id: string;
    type: string;
    title: string;
    status: string;
    createdAt: string;
  }>;
}

interface FacultyAttendanceData {
  authorizedSubjects: Array<{ id: string; code: string; name: string }>;
  students: Array<{ id: string; universityId: string; name: string; section?: string; overallPct: number }>;
  minAttendancePct: number;
  recentLogs: Array<{ id: string; date: string; studentName: string; subjectCode: string; status: string }>;
}

export function AttendanceView({ user }: AttendanceViewProps) {
  const [studentData, setStudentData] = useState<StudentAttendanceData | null>(null);
  const [facultyData, setFacultyData] = useState<FacultyAttendanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Student request state
  const [studentTab, setStudentTab] = useState<'subjects' | 'monthly' | 'history' | 'requests'>('subjects');
  const [reqType, setReqType] = useState<'Attendance Correction' | 'Medical Leave'>('Attendance Correction');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');

  // Faculty marking state
  const [selectedSubject, setSelectedSubject] = useState('');
  const [markDate, setMarkDate] = useState(new Date().toISOString().slice(0, 10));
  const [marksMap, setMarksMap] = useState<Record<string, 'present' | 'absent' | 'late'>>({});
  const [broadcast, setBroadcast] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (user.role === 'student') {
        const res = await erpFetch<StudentAttendanceData>('/attendance');
        setStudentData(res);
      } else {
        const res = await erpFetch<FacultyAttendanceData>('/attendance');
        setFacultyData(res);
        if (!selectedSubject && res.authorizedSubjects[0]) {
          setSelectedSubject(res.authorizedSubjects[0].id);
        }
        const initial: Record<string, 'present' | 'absent' | 'late'> = {};
        res.students.forEach((s) => {
          initial[s.id] = 'present';
        });
        setMarksMap((prev) => (Object.keys(prev).length ? prev : initial));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [user.role, selectedSubject]);

  useEffect(() => {
    load();
  }, [load]);

  const submitStudentRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await erpFetch('/services/request', {
        method: 'POST',
        body: JSON.stringify({ type: reqType, title: reqTitle, description: reqDesc }),
      });
      setReqTitle('');
      setReqDesc('');
      setSuccess(`${reqType} submitted for faculty review.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit request.');
    }
  };

  const handleSaveAttendance = async () => {
    if (!selectedSubject) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const entries = Object.entries(marksMap).map(([studentId, status]) => ({ studentId, status }));
      const res = await erpFetch<{ ok: boolean; updated: number; broadcasted: boolean }>(
        '/attendance/mark',
        {
          method: 'POST',
          body: JSON.stringify({ subjectId: selectedSubject, date: markDate, entries, broadcast }),
        }
      );
      setSuccess(
        `Saved attendance for ${res.updated} students${res.broadcasted ? ' and broadcast notification.' : '.'}`
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-48 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />;
  }

  // STUDENT ATTENDANCE
  if (user.role === 'student' && studentData) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Attendance</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Minimum {studentData.minAttendancePct}% required per subject for exam eligibility.
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Overall</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-brand-700 dark:text-blue-400">
              {studentData.overallPct}%
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 text-sm rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200">
            {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 p-3.5 text-sm rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {success}
          </div>
        )}

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto w-fit max-w-full">
          {[
            { id: 'subjects', label: 'Subject-wise' },
            { id: 'monthly', label: 'Monthly Report' },
            { id: 'history', label: 'Daily History' },
            { id: 'requests', label: 'Leave & Corrections' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStudentTab(t.id as typeof studentTab)}
              className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                studentTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {studentTab === 'subjects' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {studentData.bySubject.map((sub) => (
              <div
                key={sub.subjectId}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-slate-500">{sub.code}</p>
                    <h2 className="text-sm font-semibold mt-0.5">{sub.name}</h2>
                  </div>
                  <p
                    className={`text-lg font-mono font-bold tabular-nums ${
                      sub.shortage ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {sub.pct}%
                  </p>
                </div>
                <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${sub.shortage ? 'bg-amber-500' : 'bg-brand-600'}`}
                    style={{ width: `${Math.min(100, sub.pct)}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>Present {sub.present} · Late {sub.late} · Absent {sub.absent}</span>
                  <span>{sub.total} classes</span>
                </div>
                {sub.shortage && (
                  <p className="text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5 pt-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Below {studentData.minAttendancePct}% threshold — submit medical leave or meet advisor.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {studentTab === 'monthly' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-semibold">Monthly & Semester Summary</h2>
            <div className="space-y-4">
              {studentData.monthly.map((m) => (
                <div key={m.month} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono tabular-nums">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{m.month}</span>
                    <span>
                      {m.present}/{m.total} classes · <strong>{m.pct}%</strong>
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${m.pct < studentData.minAttendancePct ? 'bg-amber-500' : 'bg-brand-600'}`}
                      style={{ width: `${m.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {studentTab === 'history' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studentData.history.map((h) => (
                    <tr key={h.id}>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{h.date}</td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs text-slate-500 mr-2">{h.subjectCode}</span>
                        {h.subjectName}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-semibold capitalize ${
                          h.status === 'present'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : h.status === 'late'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {h.status}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{h.remark || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {studentTab === 'requests' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={submitStudentRequest}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5"
            >
              <h2 className="text-base font-semibold">Apply Correction / Medical Leave</h2>
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as typeof reqType)}
                className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option>Attendance Correction</option>
                <option>Medical Leave</option>
              </select>
              <input
                required
                placeholder="Subject & date (e.g. CS303 — Dec 20)"
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <textarea
                required
                rows={3}
                placeholder="Reason and supporting details..."
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Submit Request
              </button>
            </form>

            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h2 className="text-base font-semibold mb-3">Submitted Applications</h2>
              {studentData.requests.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No attendance requests submitted yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studentData.requests.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">{r.title}</p>
                        <p className="text-xs text-slate-500">{r.type} · <span className="font-mono">{r.createdAt}</span></p>
                      </div>
                      <span className="text-xs font-semibold text-brand-700 dark:text-blue-400 shrink-0">
                        {r.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // FACULTY & ADMIN ATTENDANCE MARKING
  if (!facultyData) return null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mark & Broadcast Attendance</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Authorized subjects only. Updates recalculate student percentages immediately.
        </p>
      </div>

      {error && (
        <div className="p-3.5 text-sm rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 p-3.5 text-sm rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="block mb-1">Authorized Subject</span>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {facultyData.authorizedSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="block mb-1">Session Date</span>
            <input
              type="date"
              value={markDate}
              onChange={(e) => setMarkDate(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                const all: Record<string, 'present' | 'absent' | 'late'> = {};
                facultyData.students.forEach((s) => {
                  all[s.id] = 'present';
                });
                setMarksMap(all);
              }}
              className="w-full min-h-[42px] text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Mark All Present
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {facultyData.students.map((stu) => {
            const val = marksMap[stu.id] || 'present';
            return (
              <div key={stu.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">{stu.name}</p>
                  <p className="text-xs font-mono text-slate-500">
                    {stu.universityId} · Overall {stu.overallPct}%
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['present', 'late', 'absent'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setMarksMap((prev) => ({ ...prev, [stu.id]: status }))}
                      className={`min-h-[38px] px-3.5 text-xs font-semibold capitalize rounded-xl border transition-colors cursor-pointer ${
                        val === status
                          ? status === 'present'
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : status === 'late'
                            ? 'bg-amber-600 border-amber-600 text-white'
                            : 'bg-red-600 border-red-600 text-white'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={broadcast}
              onChange={(e) => setBroadcast(e.target.checked)}
              className="w-4 h-4 accent-brand-700"
            />
            <Megaphone className="w-3.5 h-3.5 text-brand-700 dark:text-blue-400" />
            Broadcast attendance update to students
          </label>
          <button
            type="button"
            disabled={saving || !selectedSubject}
            onClick={handleSaveAttendance}
            className="min-h-[44px] px-6 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save & Publish Attendance'}
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <h2 className="text-base font-semibold mb-3">Recent Attendance Logs</h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          {facultyData.recentLogs.slice(0, 10).map((log) => (
            <div key={log.id} className="py-2 flex items-center justify-between gap-3">
              <p className="text-xs sm:text-sm">
                <span className="font-mono text-xs text-slate-500 mr-2">{log.date}</span>
                {log.studentName} · <span className="font-mono text-xs">{log.subjectCode}</span>
              </p>
              <span className="text-xs font-semibold capitalize">{log.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
