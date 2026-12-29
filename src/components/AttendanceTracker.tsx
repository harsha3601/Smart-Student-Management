import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { getAttendancePct, getAttendanceStanding } from '../data/seed';
import type { StudentRecord } from '../types';
import { downloadTextFile } from '../utils/api';

interface AttendanceTrackerProps {
  students: StudentRecord[];
  onRecordClass: (id: string, status: 'present' | 'late' | 'absent') => void;
}

export function AttendanceTracker({ students, onRecordClass }: AttendanceTrackerProps) {
  const [filter, setFilter] = useState<'all' | 'low' | 'critical'>('all');

  const stats = useMemo(() => {
    const nominal = students.filter((s) => getAttendancePct(s) >= 75).length;
    const warning = students.filter((s) => {
      const p = getAttendancePct(s);
      return p >= 65 && p < 75;
    }).length;
    const critical = students.filter((s) => getAttendancePct(s) < 65).length;
    const mean = students.length
      ? Number((students.reduce((sum, s) => sum + getAttendancePct(s), 0) / students.length).toFixed(1))
      : 0;
    return { nominal, warning, critical, mean };
  }, [students]);

  const filtered = useMemo(() => {
    const list = students.filter((s) => {
      const p = getAttendancePct(s);
      if (filter === 'low') return p < 75;
      if (filter === 'critical') return p < 65;
      return true;
    });
    return [...list].sort((a, b) => getAttendancePct(a) - getAttendancePct(b));
  }, [students, filter]);

  const handleExport = () => {
    const lines = [
      'USN,Name,Department,Attended,Held,Attendance %,Standing,Advisor',
      ...filtered.map((s) => {
        const p = getAttendancePct(s);
        return `${s.usn},"${s.name}",${s.department},${s.classesAttended},${s.classesHeld},${p},${getAttendanceStanding(p)},"${s.advisor}"`;
      }),
    ];
    downloadTextFile('gmu-attendance-report.csv', lines.join('\n'), 'text/csv');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Attendance Analysis</h1>
          <p className="text-sm text-slate-600 mt-1">
            Monitor eligibility against the 75% threshold, identify students needing support, and log daily session status.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Report CSV
        </button>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Mean Attendance</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">{stats.mean}%</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-emerald-800">Nominal (75%+)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-800">{stats.nominal}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-amber-800">Warning (65–74%)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-800">{stats.warning}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-red-800">Critical (&lt;65%)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-800">{stats.critical}</p>
        </div>
      </section>

      {/* Stacked Distribution Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Standing Distribution</h2>
          <p className="text-xs text-slate-500 font-mono tabular-nums">{students.length} total students</p>
        </div>
        <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden flex">
          <div
            className="bg-emerald-700 h-full transition-all"
            style={{ width: `${(stats.nominal / Math.max(students.length, 1)) * 100}%` }}
            title={`Nominal: ${stats.nominal}`}
          />
          <div
            className="bg-amber-600 h-full transition-all"
            style={{ width: `${(stats.warning / Math.max(students.length, 1)) * 100}%` }}
            title={`Warning: ${stats.warning}`}
          />
          <div
            className="bg-red-700 h-full transition-all"
            style={{ width: `${(stats.critical / Math.max(students.length, 1)) * 100}%` }}
            title={`Critical: ${stats.critical}`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
          <span>Nominal: {stats.nominal} students (eligible)</span>
          <span>Warning: {stats.warning} students (mentor follow-up)</span>
          <span>Critical: {stats.critical} students (immediate counseling)</span>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
            filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All Students ({students.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('low')}
          className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
            filter === 'low' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Below 75% ({stats.warning + stats.critical})
        </button>
        <button
          type="button"
          onClick={() => setFilter('critical')}
          className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
            filter === 'critical' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Critical ({stats.critical})
        </button>
      </div>

      {/* Attendance Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3 text-right">Sessions</th>
                <th className="px-4 py-3 text-right">Rate</th>
                <th className="px-4 py-3">Standing</th>
                <th className="px-4 py-3 text-right">Classes to 75%</th>
                <th className="px-4 py-3 text-right">Log Next Session</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((stu) => {
                const pct = getAttendancePct(stu);
                const standing = getAttendanceStanding(pct);
                // Minimum consecutive attended classes x such that (attended + x) / (held + x) >= 0.75 => x >= 3*held - 4*attended
                const needed = Math.max(0, Math.ceil(3 * stu.classesHeld - 4 * stu.classesAttended));
                return (
                  <tr key={stu.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{stu.name}</p>
                      <p className="text-xs font-mono text-slate-500">{stu.usn}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {stu.department}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {stu.classesAttended} / {stu.classesHeld}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        standing === 'Critical'
                          ? 'text-red-700'
                          : standing === 'Warning'
                          ? 'text-amber-700'
                          : 'text-emerald-800'
                      }`}
                    >
                      {pct}%
                    </td>
                    <td
                      className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${
                        standing === 'Critical'
                          ? 'text-red-700'
                          : standing === 'Warning'
                          ? 'text-amber-700'
                          : 'text-emerald-800'
                      }`}
                    >
                      {standing}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {needed > 0 ? `+${needed} classes` : 'Eligible'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onRecordClass(stu.id, 'present')}
                          className="px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded cursor-pointer"
                        >
                          Present
                        </button>
                        <button
                          type="button"
                          onClick={() => onRecordClass(stu.id, 'late')}
                          className="px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded cursor-pointer"
                        >
                          Late
                        </button>
                        <button
                          type="button"
                          onClick={() => onRecordClass(stu.id, 'absent')}
                          className="px-2.5 py-1 text-xs font-medium text-red-800 bg-red-50 border border-red-200 hover:bg-red-100 rounded cursor-pointer"
                        >
                          Absent
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
