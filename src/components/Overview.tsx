import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Compass,
  FileText,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { getAttendancePct, getAverageMarks } from '../data/seed';
import type { CampusDataState, NavSection, UserRole } from '../types';

interface OverviewProps {
  data: CampusDataState;
  role: UserRole;
  onNavigate: (section: NavSection) => void;
}

const ROLE_INTRO: Record<UserRole, { heading: string; summary: string; primaryCta: string; target: NavSection }> = {
  student: {
    heading: 'Academic support, events, and career guidance in one place.',
    summary:
      'Use the grounded campus assistant for course and policy questions, turn lecture topics into revision notes and quizzes, register for upcoming workshops, and explore tailored career pathways.',
    primaryCta: 'Open Campus Chatbot',
    target: 'chatbot',
  },
  faculty: {
    heading: 'Monitor cohort progress and accelerate classroom preparation.',
    summary:
      'Track student marks and attendance thresholds in real time, draft structured assignments and quiz sheets, analyze feedback themes, and verify AI-assisted workflows before publishing.',
    primaryCta: 'Open Content Generator',
    target: 'content',
  },
  admin: {
    heading: 'Unified visibility across campus academics, resources, and ethics.',
    summary:
      'Oversee attendance compliance, facility utilization across labs and halls, recurring student feedback themes, and the UG26AI1101 Smart Campus governance checklist.',
    primaryCta: 'Review Analytics',
    target: 'attendance',
  },
};

export function Overview({ data, role, onNavigate }: OverviewProps) {
  const totalStudents = data.students.length;
  const avgMarks = totalStudents
    ? Number((data.students.reduce((sum, s) => sum + getAverageMarks(s), 0) / totalStudents).toFixed(1))
    : 0;
  const avgAttendance = totalStudents
    ? Number((data.students.reduce((sum, s) => sum + getAttendancePct(s), 0) / totalStudents).toFixed(1))
    : 0;
  const belowThreshold = data.students.filter((s) => getAttendancePct(s) < 75);
  const availableResources = data.resources.filter((r) => r.status === 'Available').length;
  const avgFeedback = data.feedback.length
    ? Number((data.feedback.reduce((sum, f) => sum + f.rating, 0) / data.feedback.length).toFixed(1))
    : 0;

  // Department average marks for SVG bar chart
  const deptGroups = Array.from(new Set(data.students.map((s) => s.department))).map((dept) => {
    const members = data.students.filter((s) => s.department === dept);
    const marks = members.reduce((sum, s) => sum + getAverageMarks(s), 0) / members.length;
    const attendance = members.reduce((sum, s) => sum + getAttendancePct(s), 0) / members.length;
    return {
      dept,
      count: members.length,
      avgMarks: Number(marks.toFixed(1)),
      avgAttendance: Number(attendance.toFixed(1)),
    };
  });

  const intro = ROLE_INTRO[role];

  const tools: Array<{
    section: NavSection;
    title: string;
    description: string;
    icon: typeof MessageSquare;
  }> = [
    {
      section: 'chatbot',
      title: 'Campus AI Chatbot',
      description: 'Ask about courses, 75% attendance rules, events, and lab availability.',
      icon: MessageSquare,
    },
    {
      section: 'academic',
      title: 'Academic Assistant',
      description: 'Generate lecture notes, concise summaries, practice prompts, and live quizzes.',
      icon: BookOpen,
    },
    {
      section: 'content',
      title: 'Content Generator',
      description: 'Draft assignments, announcements, quiz sheets, and institutional reports.',
      icon: FileText,
    },
    {
      section: 'career',
      title: 'Career Guidance',
      description: 'Map skills and interests to career tracks, projects, and certifications.',
      icon: Compass,
    },
    {
      section: 'responsible-ai',
      title: 'Responsible AI Audit',
      description: 'Review privacy, bias, and academic integrity safeguards for campus prompts.',
      icon: ShieldCheck,
    },
    {
      section: 'events',
      title: 'Event Management',
      description: 'Schedule workshops, track registrations, and publish event announcements.',
      icon: CalendarDays,
    },
  ];

  const upcomingEvents = [...data.events]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const checklistDone = Object.values(data.responsibleChecks).filter(Boolean).length;
  const checklistTotal = Object.keys(data.responsibleChecks).length;

  return (
    <div className="space-y-8">
      {/* Hero Banner — clean architectural surface, zero pill clutter */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 md:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-slate-500">
            GM University, Davanagere
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono">UG26AI1101</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            Introduction to AI PBL
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            {intro.heading}
          </h1>
          <p className="text-sm md:text-[15px] leading-relaxed text-slate-600 max-w-xl">
            {intro.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(intro.target)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-maroon-800 hover:bg-maroon-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {intro.primaryCta}
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pbl-hub')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            PBL Rubric & Report
          </button>
        </div>
      </section>

      {/* Single-elevation 4-column metric strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Campus summary metrics">
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-lg p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Cohort Average Marks</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">{avgMarks}%</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">{totalStudents} students · 5 subjects</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-lg p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Mean Attendance</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">{avgAttendance}%</p>
          <p className="mt-1 text-xs font-medium text-amber-700 tabular-nums">
            {belowThreshold.length} below 75% threshold
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('resources')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-lg p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Campus Resources</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {availableResources} / {data.resources.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Available for booking</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('feedback')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-lg p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Student Feedback</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">{avgFeedback} / 5</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {data.feedback.length} entries · {checklistDone}/{checklistTotal} ethics checks
          </p>
        </button>
      </section>

      {/* Two-column analytics & alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Department marks & attendance SVG chart */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Department Performance Snapshot</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Average marks (maroon) versus attendance rate (slate) with 75% eligibility line.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-xs font-medium text-maroon-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Inspect records
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-center">
            <svg viewBox="0 0 560 220" className="w-full h-auto" role="img" aria-label="Department average marks and attendance bar chart">
              {/* Grid lines */}
              {[0, 25, 50, 75, 100].map((val) => {
                const y = 180 - val * 1.5;
                return (
                  <g key={val}>
                    <line
                      x1="36"
                      x2="545"
                      y1={y}
                      y2={y}
                      stroke={val === 75 ? '#B45309' : '#E2E8F0'}
                      strokeDasharray={val === 75 ? '4 4' : undefined}
                      strokeWidth="1"
                    />
                    <text
                      x="30"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px]"
                      style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {deptGroups.map((g, idx) => {
                const groupWidth = 500 / Math.max(deptGroups.length, 1);
                const centerX = 42 + groupWidth * idx + groupWidth / 2;
                const marksH = g.avgMarks * 1.5;
                const attH = g.avgAttendance * 1.5;
                return (
                  <g key={g.dept}>
                    <rect
                      x={centerX - 21}
                      y={180 - marksH}
                      width="18"
                      height={marksH}
                      rx="2"
                      fill="#6B1D24"
                    >
                      <title>{`${g.dept} Avg Marks: ${g.avgMarks}%`}</title>
                    </rect>
                    <rect
                      x={centerX + 3}
                      y={180 - attH}
                      width="18"
                      height={attH}
                      rx="2"
                      fill="#64748B"
                    >
                      <title>{`${g.dept} Avg Attendance: ${g.avgAttendance}%`}</title>
                    </rect>
                    <text
                      x={centerX}
                      y="198"
                      textAnchor="middle"
                      className="fill-slate-600 text-[11px] font-medium"
                    >
                      {g.dept}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-maroon-800 inline-block" aria-hidden="true" />
                Avg Marks (%)
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 inline-block" aria-hidden="true" />
                Avg Attendance (%)
              </span>
              <span className="inline-flex items-center gap-2 text-amber-800">
                <span className="w-4 border-t border-dashed border-amber-700 inline-block" aria-hidden="true" />
                75% Exam Eligibility Line
              </span>
            </div>
          </div>
        </section>

        {/* Attendance Alerts List */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Attendance Attention Queue</h2>
              <p className="text-xs text-slate-500 mt-0.5">Students currently below the 75% threshold.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-medium text-maroon-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage
            </button>
          </div>

          {belowThreshold.length === 0 ? (
            <p className="text-sm text-emerald-800 py-8 text-center">
              All tracked students meet the 75% attendance requirement.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {belowThreshold.slice(0, 5).map((student) => {
                const pct = getAttendancePct(student);
                const isCritical = pct < 65;
                return (
                  <div key={student.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{student.name}</p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono">{student.usn}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        {student.department}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-mono font-semibold tabular-nums ${
                          isCritical ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {pct}%
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          isCritical ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {isCritical ? 'Critical' : 'Warning'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Integrated AI Ecosystem Grid */}
      <section aria-labelledby="ecosystem-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 id="ecosystem-heading" className="text-lg font-semibold text-slate-900">
            Integrated AI Ecosystem
          </h2>
          <p className="text-xs text-slate-500">Six core intelligent services connected to live campus state</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.section}
                type="button"
                onClick={() => onNavigate(tool.section)}
                className="group text-left bg-white border border-slate-200 hover:border-maroon-700/40 rounded-lg p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Icon className="w-5 h-5 text-maroon-800" />
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-maroon-800 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h3 className="text-[15px] font-semibold text-slate-900">{tool.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-600">{tool.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Upcoming Events preview */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-base font-semibold text-slate-900">Upcoming Campus Events</h2>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="text-xs font-medium text-maroon-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all {data.events.length} events
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {upcomingEvents.map((ev) => (
            <div key={ev.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-900">{ev.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {ev.category}
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                  {ev.date} · {ev.time}
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                  {ev.venue}
                </p>
              </div>
              <div className="text-xs text-slate-600 font-mono tabular-nums shrink-0">
                {ev.registered}/{ev.capacity} registered
                {ev.isRegisteredByUser ? ' · Registered' : ''}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
