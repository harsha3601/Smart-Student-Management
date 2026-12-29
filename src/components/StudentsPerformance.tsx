import { useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2, X } from 'lucide-react';
import {
  getAttendancePct,
  getAttendanceStanding,
  getAverageMarks,
  SUBJECT_LABELS,
} from '../data/seed';
import type { StudentRecord } from '../types';
import { downloadTextFile, postJson } from '../utils/api';
import { ErrorBanner } from './BrandMark';

interface StudentsPerformanceProps {
  students: StudentRecord[];
  onAdd: (student: StudentRecord) => void;
  onUpdate: (student: StudentRecord) => void;
  onDelete: (id: string) => void;
}

interface PerformanceInsights {
  overview: string;
  keyFindings: string[];
  subjectBottlenecks: string[];
  attendanceRiskSummary: string;
  recommendedInterventions: string[];
}

export function StudentsPerformance({
  students,
  onAdd,
  onUpdate,
  onDelete,
}: StudentsPerformanceProps) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [newForm, setNewForm] = useState({
    usn: '',
    name: '',
    department: 'AI & ML' as StudentRecord['department'],
    semester: 1,
    email: '',
    advisor: 'Dr. Kavitha Rao',
    introAI: 78,
    python: 80,
    maths: 74,
    dataStructures: 76,
    digitalLogic: 75,
    classesHeld: 48,
    classesAttended: 40,
  });

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [insights, setInsights] = useState<PerformanceInsights | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchDept = deptFilter === 'All' || s.department === deptFilter;
      const matchQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.usn.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q);
      return matchDept && matchQ;
    });
  }, [students, search, deptFilter]);

  const subjectAverages = useMemo(() => {
    const keys = Object.keys(SUBJECT_LABELS) as Array<keyof StudentRecord['marks']>;
    return keys.map((k) => {
      const avg = students.length
        ? students.reduce((sum, s) => sum + s.marks[k], 0) / students.length
        : 0;
      return { key: k, label: SUBJECT_LABELS[k], avg: Number(avg.toFixed(1)) };
    });
  }, [students]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.name.trim() || !newForm.usn.trim()) return;
    onAdd({
      id: `stu-${Date.now()}`,
      usn: newForm.usn.trim().toUpperCase(),
      name: newForm.name.trim(),
      department: newForm.department,
      semester: Number(newForm.semester) || 1,
      email: newForm.email.trim() || `${newForm.usn.trim().toLowerCase()}@gmu.ac.in`,
      advisor: newForm.advisor.trim() || 'Faculty Advisor',
      marks: {
        introAI: Math.min(100, Math.max(0, Number(newForm.introAI))),
        python: Math.min(100, Math.max(0, Number(newForm.python))),
        maths: Math.min(100, Math.max(0, Number(newForm.maths))),
        dataStructures: Math.min(100, Math.max(0, Number(newForm.dataStructures))),
        digitalLogic: Math.min(100, Math.max(0, Number(newForm.digitalLogic))),
      },
      classesHeld: Math.max(1, Number(newForm.classesHeld)),
      classesAttended: Math.min(
        Math.max(1, Number(newForm.classesHeld)),
        Math.max(0, Number(newForm.classesAttended))
      ),
      todayStatus: 'present',
    });
    setShowAdd(false);
    setNewForm({
      ...newForm,
      usn: '',
      name: '',
      email: '',
    });
  };

  const handleRunAiAnalysis = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const below75 = students.filter((s) => getAttendancePct(s) < 75);
      const below60Marks = students.filter((s) => getAverageMarks(s) < 60);
      const summary = {
        totalStudents: students.length,
        cohortAvgMarks: Number(
          (students.reduce((sum, s) => sum + getAverageMarks(s), 0) / Math.max(students.length, 1)).toFixed(1)
        ),
        cohortAvgAttendance: Number(
          (students.reduce((sum, s) => sum + getAttendancePct(s), 0) / Math.max(students.length, 1)).toFixed(1)
        ),
        below75AttendanceCount: below75.length,
        below65AttendanceCount: students.filter((s) => getAttendancePct(s) < 65).length,
        below60MarksCount: below60Marks.length,
        subjectAverages,
        departmentBreakdown: ['AI & ML', 'CSE', 'Data Science', 'ISE', 'ECE'].map((d) => {
          const list = students.filter((s) => s.department === d);
          return {
            department: d,
            count: list.length,
            avgMarks: list.length
              ? Number((list.reduce((sum, s) => sum + getAverageMarks(s), 0) / list.length).toFixed(1))
              : 0,
            avgAttendance: list.length
              ? Number((list.reduce((sum, s) => sum + getAttendancePct(s), 0) / list.length).toFixed(1))
              : 0,
          };
        }),
      };

      const res = await postJson<{ insights: PerformanceInsights }>('/api/ai/analyze-performance', {
        summary,
      });
      setInsights(res.insights);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to analyze performance.');
    } finally {
      setAiLoading(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      'USN',
      'Name',
      'Department',
      'Semester',
      'Intro to AI',
      'Python',
      'Maths',
      'Data Structures',
      'Digital Logic',
      'Average %',
      'Attendance %',
      'Standing',
    ];
    const rows = filtered.map((s) => {
      const att = getAttendancePct(s);
      return [
        s.usn,
        `"${s.name}"`,
        s.department,
        s.semester,
        s.marks.introAI,
        s.marks.python,
        s.marks.maths,
        s.marks.dataStructures,
        s.marks.digitalLogic,
        getAverageMarks(s),
        att,
        getAttendanceStanding(att),
      ].join(',');
    });
    downloadTextFile('gmu-student-performance.csv', [headers.join(','), ...rows].join('\n'), 'text/csv');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Students & Performance</h1>
          <p className="text-sm text-slate-600 mt-1">
            Add, search, and update student marks across Semester 1 subjects and generate AI performance insights.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleRunAiAnalysis}
            disabled={aiLoading}
            className="px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            {aiLoading ? 'Analyzing...' : 'Run AI Analysis'}
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-maroon-800 hover:bg-maroon-900 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Student
          </button>
        </div>
      </div>

      {aiError && <ErrorBanner message={aiError} onRetry={handleRunAiAnalysis} />}

      {insights && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">AI Performance Insights (Anonymized Cohort)</h2>
              <p className="text-sm leading-relaxed text-slate-600 mt-1">{insights.overview}</p>
            </div>
            <button
              type="button"
              onClick={() => setInsights(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Dismiss insights"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-slate-100 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-2">Key Findings</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-slate-600">
                {insights.keyFindings.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-2">Subject Bottlenecks</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-slate-600">
                {insights.subjectBottlenecks.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-1.5">Attendance Risk Summary</h3>
              <p className="text-slate-600 leading-relaxed">{insights.attendanceRiskSummary}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-2">Supportive Interventions</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-slate-600">
                {insights.recommendedInterventions.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Subject Averages Visualization */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Subject Mean Scores</h2>
        <div className="space-y-3">
          {subjectAverages.map((sub) => (
            <div key={sub.key} className="grid grid-cols-12 items-center gap-3">
              <span className="col-span-5 sm:col-span-4 text-xs text-slate-700 truncate">{sub.label}</span>
              <div className="col-span-5 sm:col-span-7 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-maroon-800 rounded-full transition-all"
                  style={{ width: `${Math.min(100, sub.avg)}%` }}
                />
              </div>
              <span className="col-span-2 sm:col-span-1 text-right text-xs font-mono font-medium tabular-nums text-slate-900">
                {sub.avg}%
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, USN, or branch..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {['All', 'AI & ML', 'CSE', 'Data Science', 'ISE', 'ECE'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDeptFilter(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                deptFilter === d
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Add Student Form */}
      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-300 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Add Student Record</h2>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              placeholder="USN (e.g. GM26AI030)"
              value={newForm.usn}
              onChange={(e) => setNewForm({ ...newForm, usn: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
            <input
              required
              placeholder="Full Name"
              value={newForm.name}
              onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <select
              value={newForm.department}
              onChange={(e) =>
                setNewForm({ ...newForm, department: e.target.value as StudentRecord['department'] })
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option>AI & ML</option>
              <option>CSE</option>
              <option>Data Science</option>
              <option>ISE</option>
              <option>ECE</option>
            </select>
            <input
              placeholder="Faculty Advisor"
              value={newForm.advisor}
              onChange={(e) => setNewForm({ ...newForm, advisor: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(Object.keys(SUBJECT_LABELS) as Array<keyof StudentRecord['marks']>).map((key) => (
              <label key={key} className="text-xs text-slate-600">
                <span className="block mb-1 truncate">{SUBJECT_LABELS[key]}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newForm[key]}
                  onChange={(e) => setNewForm({ ...newForm, [key]: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md font-mono"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-maroon-800 hover:bg-maroon-900 rounded-md cursor-pointer"
            >
              Save Student
            </button>
          </div>
        </form>
      )}

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">USN</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3 text-right">AI</th>
                <th className="px-4 py-3 text-right">Python</th>
                <th className="px-4 py-3 text-right">Maths</th>
                <th className="px-4 py-3 text-right">Average</th>
                <th className="px-4 py-3 text-right">Attendance</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                    No student records match your current search or filter.
                  </td>
                </tr>
              ) : (
                filtered.map((stu) => {
                  const avg = getAverageMarks(stu);
                  const att = getAttendancePct(stu);
                  const standing = getAttendanceStanding(att);
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {stu.usn}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {stu.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {stu.department}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {stu.marks.introAI}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {stu.marks.python}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {stu.marks.maths}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {avg}%
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          standing === 'Critical'
                            ? 'text-red-700 font-semibold'
                            : standing === 'Warning'
                            ? 'text-amber-700 font-semibold'
                            : 'text-emerald-800'
                        }`}
                      >
                        {att}% ({standing})
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditing({ ...stu, marks: { ...stu.marks } })}
                            className="text-xs font-medium text-maroon-800 hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(stu.id)}
                            className="text-slate-400 hover:text-red-700 transition-colors cursor-pointer"
                            aria-label={`Delete ${stu.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Edit Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-student-title"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="edit-student-title" className="text-base font-semibold text-slate-900">
                Edit Marks — {editing.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 font-mono">
              {editing.usn} · {editing.department} · Advisor: {editing.advisor}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {(Object.keys(SUBJECT_LABELS) as Array<keyof StudentRecord['marks']>).map((key) => (
                <label key={key} className="text-xs text-slate-700">
                  <span className="block mb-1">{SUBJECT_LABELS[key]}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editing.marks[key]}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        marks: {
                          ...editing.marks,
                          [key]: Math.min(100, Math.max(0, Number(e.target.value))),
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdate(editing);
                  setEditing(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-maroon-800 hover:bg-maroon-900 rounded-md cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
