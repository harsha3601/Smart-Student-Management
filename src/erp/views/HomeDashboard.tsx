import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Building2,
  Bus,
  CalendarDays,
  CreditCard,
  FileCheck2,
  GraduationCap,
  IdCard,
  Library,
  Megaphone,
  MessageSquareHeart,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { PublicUser, UniversityConfig } from '../../../server/erpTypes';
import { erpFetch, formatINR } from '../api';

export type ErpRoute =
  | 'home'
  | 'attendance'
  | 'academics'
  | 'payments'
  | 'profile'
  | 'services'
  | 'feedback'
  | 'notifications'
  | 'admin';

export interface DeepLinkTarget {
  route: ErpRoute;
  subTab?: string;
}

interface HomeDashboardProps {
  user: PublicUser;
  config: UniversityConfig;
  onNavigate: (target: DeepLinkTarget) => void;
}

interface StudentDash {
  role: 'student';
  todayLabel: string;
  overallAttendancePct: number;
  todayAttendancePct: number;
  shortageSubjects: Array<{ code: string; name: string; pct: number }>;
  sgpa: number;
  cgpa: number;
  pendingFeeTotal: number;
  pendingFeesCount: number;
  unreadCount: number;
  todaySchedule: Array<{
    id: string;
    startTime: string;
    endTime: string;
    subjectCode: string;
    subjectName: string;
    facultyName: string;
    room: string;
    sessionType: string;
  }>;
  upcomingExams: Array<{
    id: string;
    subjectCode: string;
    subjectName: string;
    examType: string;
    date: string;
    time: string;
  }>;
  latestMarks: Array<{
    id: string;
    subjectCode: string;
    subjectName: string;
    total: number;
    grade: string;
  }>;
  upcomingAssignments: Array<{
    id: string;
    title: string;
    subjectCode: string;
    dueDate: string;
    submissionStatus: string;
  }>;
  recentAnnouncements: Array<{
    id: string;
    title: string;
    category: string;
    createdAt: string;
  }>;
}

interface FacultyDash {
  role: 'faculty';
  todayLabel: string;
  assignedSubjectsCount: number;
  studentsCount: number;
  pendingSubmissions: number;
  openQueries: number;
  unreadCount: number;
  assignedSubjects: Array<{ id: string; code: string; name: string; credits: number; type: string }>;
  todaySchedule: Array<{
    id: string;
    startTime: string;
    endTime: string;
    subjectCode: string;
    subjectName: string;
    room: string;
    sessionType: string;
  }>;
  recentAnnouncements: Array<{ id: string; title: string; category: string; createdAt: string }>;
}

interface AdminDash {
  role: 'admin';
  todayLabel: string;
  studentsCount: number;
  facultyCount: number;
  departmentsCount: number;
  subjectsCount: number;
  collectedTotal: number;
  pendingTotal: number;
  openRequests: number;
  unreadCount: number;
  recentAnnouncements: Array<{ id: string; title: string; category: string; createdAt: string }>;
}

type DashPayload = StudentDash | FacultyDash | AdminDash;

function RingGauge({ value, color = '#1D4ED8' }: { value: number; color?: string }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(100, Math.max(0, value)) / 100) * circ;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" className="shrink-0" aria-hidden="true">
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke="currentColor"
        className="text-slate-200 dark:text-slate-700"
        strokeWidth="5"
      />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform="rotate(-90 28 28)"
      />
    </svg>
  );
}

export function HomeDashboard({ user, config, onNavigate }: HomeDashboardProps) {
  const [data, setData] = useState<DashPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    erpFetch<DashPayload>('/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
        {error || 'Dashboard data is unavailable.'}
      </div>
    );
  }

  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');

  // STUDENT VIEW
  if (data.role === 'student') {
    const shortcuts: Array<{ label: string; icon: typeof CalendarDays; target: DeepLinkTarget }> = [
      { label: 'Timetable', icon: CalendarDays, target: { route: 'academics', subTab: 'timetable' } },
      { label: 'Exams & Ticket', icon: FileCheck2, target: { route: 'academics', subTab: 'exams' } },
      { label: 'Quizzes', icon: GraduationCap, target: { route: 'academics', subTab: 'quizzes' } },
      { label: 'Assignments', icon: BookOpen, target: { route: 'academics', subTab: 'assignments' } },
      { label: 'Library', icon: Library, target: { route: 'services', subTab: 'library' } },
      { label: 'Hostel', icon: Building2, target: { route: 'services', subTab: 'hostel' } },
      { label: 'Transport', icon: Bus, target: { route: 'services', subTab: 'transport' } },
      { label: 'ID Card', icon: IdCard, target: { route: 'services', subTab: 'idcard' } },
    ];

    return (
      <div className="space-y-6">
        {/* Profile Header Card */}
        <section className="bg-brand-700 text-white rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-white/30 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center font-display font-bold text-xl shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs text-blue-100 truncate">
                {config.name} · {data.todayLabel}
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">{user.name}</h1>
              <p className="text-xs text-blue-100 font-mono truncate mt-0.5">
                {user.universityId} · {user.program} · Sem {user.semester}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({ route: 'notifications' })}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {data.unreadCount} Unread Notices
          </button>
        </section>

        {/* Attendance Shortage Alert */}
        {data.shortageSubjects.length > 0 && (
          <button
            type="button"
            onClick={() => onNavigate({ route: 'attendance' })}
            className="w-full text-left flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 cursor-pointer"
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Attendance Shortage Warning</p>
              <p className="text-xs mt-0.5">
                {data.shortageSubjects.map((s) => `${s.code} (${s.pct}%)`).join(', ')} — below the {config.minAttendancePct}% eligibility requirement.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 mt-1" />
          </button>
        )}

        {/* Key KPIs */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate({ route: 'attendance' })}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-2 hover:border-brand-500 transition-colors cursor-pointer"
          >
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Overall Attendance</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">{data.overallAttendancePct}%</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                Today: {data.todayAttendancePct}%
              </p>
            </div>
            <RingGauge
              value={data.overallAttendancePct}
              color={data.overallAttendancePct >= config.minAttendancePct ? '#1D4ED8' : '#D97706'}
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ route: 'academics', subTab: 'marks' })}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-brand-500 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">CGPA / SGPA</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {data.cgpa.toFixed(2)}
            </p>
            <p className="text-[11px] text-brand-700 dark:text-blue-400 font-mono mt-0.5">
              Sem {user.semester} SGPA: {data.sgpa.toFixed(2)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ route: 'payments' })}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-brand-500 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">Pending Fees</p>
            <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {formatINR(data.pendingFeeTotal)}
            </p>
            <p className={`text-[11px] mt-0.5 font-medium ${data.pendingFeesCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
              {data.pendingFeesCount > 0 ? `${data.pendingFeesCount} due items` : 'All paid'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ route: 'academics', subTab: 'exams' })}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-brand-500 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">Next Exam</p>
            <p className="text-lg font-bold font-mono mt-1 text-slate-900 dark:text-white truncate">
              {data.upcomingExams[0]?.subjectCode || 'None'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
              {data.upcomingExams[0]?.date || '—'}
            </p>
          </button>
        </section>

        {/* Quick-Access Shortcuts */}
        <section>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Quick Access</h2>
          <div className="grid grid-cols-4 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {shortcuts.map((sc) => {
              const Icon = sc.icon;
              return (
                <button
                  key={sc.label}
                  type="button"
                  onClick={() => onNavigate(sc.target)}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-500 rounded-2xl p-3 flex flex-col items-center justify-center gap-2 min-h-[78px] transition-colors cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-blue-950/60 flex items-center justify-center text-brand-700 dark:text-blue-400">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 text-center leading-tight">
                    {sc.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Feedback & Grievance Direct Actions */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate({ route: 'feedback', subTab: 'feedback' })}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-500 rounded-2xl p-4 flex items-center gap-3.5 transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-xl bg-brand-50 dark:bg-blue-950/60 flex items-center justify-center text-brand-700 dark:text-blue-400 shrink-0">
              <MessageSquareHeart className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Share Feedback</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Rate courses, labs, hostel, transport, and campus services.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ route: 'feedback', subTab: 'grievance' })}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500 rounded-2xl p-4 flex items-center gap-3.5 transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">File a Grievance</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Raise issues confidentially with priority and ticket tracking.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </section>

        {/* Timetable + Assignments + Results Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Today's Timetable */}
          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold">Today’s Timetable ({data.todayLabel})</h2>
              <button
                type="button"
                onClick={() => onNavigate({ route: 'academics', subTab: 'timetable' })}
                className="text-xs font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Full week
              </button>
            </div>
            {data.todaySchedule.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No scheduled lectures today.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.todaySchedule.map((slot) => (
                  <div key={slot.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {slot.subjectName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-mono">{slot.subjectCode}</span> · {slot.facultyName} · Room {slot.room}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono font-semibold text-brand-700 dark:text-blue-400">
                        {slot.startTime}–{slot.endTime}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{slot.sessionType}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Assignment Deadlines */}
          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold">Assignment Deadlines</h2>
              <button
                type="button"
                onClick={() => onNavigate({ route: 'academics', subTab: 'assignments' })}
                className="text-xs font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Open all
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.upcomingAssignments.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{a.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                      {a.subjectCode} · Due {a.dueDate}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      a.submissionStatus === 'Graded' || a.submissionStatus === 'Submitted'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {a.submissionStatus}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Latest Results & Announcements */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold">Latest Examination Results</h2>
              <button
                type="button"
                onClick={() => onNavigate({ route: 'academics', subTab: 'marks' })}
                className="text-xs font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Grade card
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.latestMarks.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{m.subjectName}</p>
                    <p className="text-xs font-mono text-slate-500">{m.subjectCode}</p>
                  </div>
                  <p className="font-mono tabular-nums font-semibold shrink-0">
                    {m.total}/100 · <span className="text-brand-700 dark:text-blue-400">{m.grade}</span>
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold">Announcements</h2>
              <button
                type="button"
                onClick={() => onNavigate({ route: 'notifications' })}
                className="text-xs font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentAnnouncements.map((n) => (
                <div key={n.id} className="py-2.5">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{n.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {n.category} · <span className="font-mono">{n.createdAt.slice(0, 10)}</span>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // FACULTY DASHBOARD
  if (data.role === 'faculty') {
    return (
      <div className="space-y-6">
        <section className="bg-brand-700 text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs text-blue-100">Faculty Portal · {data.todayLabel}</p>
            <h1 className="text-2xl font-bold mt-1">{user.name}</h1>
            <p className="text-xs text-blue-100 font-mono mt-0.5">
              {user.universityId} · {user.designation}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate({ route: 'attendance' })}
              className="px-4 py-2.5 min-h-[44px] text-xs font-semibold text-brand-900 bg-white hover:bg-blue-50 rounded-xl cursor-pointer"
            >
              Mark Attendance
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ route: 'notifications' })}
              className="px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl cursor-pointer"
            >
              Send Notice
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ route: 'feedback', subTab: 'feedback' })}
              className="px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl cursor-pointer"
            >
              Feedback & Grievance
            </button>
          </div>
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <p className="text-xs text-slate-500">Assigned Subjects</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1">{data.assignedSubjectsCount}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <p className="text-xs text-slate-500">Enrolled Students</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1">{data.studentsCount}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ route: 'academics', subTab: 'assignments' })}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-brand-500 cursor-pointer"
          >
            <p className="text-xs text-slate-500">Pending Evaluations</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-700 dark:text-amber-400">
              {data.pendingSubmissions}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ route: 'academics', subTab: 'queries' })}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-brand-500 cursor-pointer"
          >
            <p className="text-xs text-slate-500">Open Queries</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-brand-700 dark:text-blue-400">
              {data.openQueries}
            </p>
          </button>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="text-base font-semibold mb-3">Assigned Subjects</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.assignedSubjects.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{s.name}</p>
                    <p className="text-xs font-mono text-slate-500">{s.code} · {s.type} · {s.credits} Credits</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ route: 'academics', subTab: 'marks' })}
                    className="text-xs font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Enter marks
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="text-base font-semibold mb-3">Today’s Teaching Schedule</h2>
            {data.todaySchedule.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No lectures assigned today.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.todaySchedule.map((slot) => (
                  <div key={slot.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{slot.subjectName}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {slot.subjectCode} · Room {slot.room} · {slot.sessionType}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-brand-700 dark:text-blue-400 shrink-0">
                      {slot.startTime}–{slot.endTime}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // ADMIN DASHBOARD
  return (
    <div className="space-y-6">
      <section className="bg-slate-900 text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs text-slate-300">{config.name} · Administrator Console</p>
          <h1 className="text-2xl font-bold mt-1">{user.name}</h1>
          <p className="text-xs text-slate-300 mt-0.5">{config.academicYear}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({ route: 'admin' })}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-xl cursor-pointer shrink-0"
        >
          <Settings className="w-4 h-4" />
          Open Admin Console
        </button>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <Users className="w-4 h-4 text-brand-700 dark:text-blue-400 mb-2" />
          <p className="text-xs text-slate-500">Students / Faculty</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-0.5">
            {data.studentsCount} / {data.facultyCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <CreditCard className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mb-2" />
          <p className="text-xs text-slate-500">Fees Collected</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-0.5">{formatINR(data.collectedTotal)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 mb-2" />
          <p className="text-xs text-slate-500">Pending Fees</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-0.5">{formatINR(data.pendingTotal)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <ShieldCheck className="w-4 h-4 text-brand-700 dark:text-blue-400 mb-2" />
          <p className="text-xs text-slate-500">Open Requests</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-0.5">{data.openRequests}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate({ route: 'admin', subTab: 'users' })}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-500 rounded-2xl p-5 cursor-pointer"
        >
          <Users className="w-5 h-5 text-brand-700 dark:text-blue-400 mb-2" />
          <h2 className="text-sm font-semibold">Manage Users & Roles</h2>
          <p className="text-xs text-slate-500 mt-1">Add students or faculty, control active status and permissions.</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate({ route: 'admin', subTab: 'fees' })}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-500 rounded-2xl p-5 cursor-pointer"
        >
          <CreditCard className="w-5 h-5 text-brand-700 dark:text-blue-400 mb-2" />
          <h2 className="text-sm font-semibold">Fees & CSV Exports</h2>
          <p className="text-xs text-slate-500 mt-1">Assign fee charges, monitor payments, and download reports.</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate({ route: 'feedback', subTab: 'grievance' })}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500 rounded-2xl p-5 cursor-pointer"
        >
          <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 mb-2" />
          <h2 className="text-sm font-semibold">Feedback & Grievances</h2>
          <p className="text-xs text-slate-500 mt-1">Review student ratings, investigate grievances, and post updates.</p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate({ route: 'notifications' })}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-500 rounded-2xl p-5 cursor-pointer"
        >
          <Megaphone className="w-5 h-5 text-brand-700 dark:text-blue-400 mb-2" />
          <h2 className="text-sm font-semibold">Global Announcements</h2>
          <p className="text-xs text-slate-500 mt-1">Broadcast emergency notices, holiday alerts, and exam updates.</p>
        </button>
      </div>
    </div>
  );
}
