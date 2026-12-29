import { ExternalLink, Printer } from 'lucide-react';
import { PBL_TIMELINE, REPORT_SECTIONS, RUBRIC_A, RUBRIC_B, RUBRIC_C } from '../data/seed';
import type { ContributionMember } from '../types';

interface PblHubProps {
  team: ContributionMember[];
  onUpdateMember: (id: string, patch: Partial<ContributionMember>) => void;
}

export function PblHub({ team, onUpdateMember }: PblHubProps) {
  const totalPct = team.reduce((sum, m) => sum + (Number(m.percentage) || 0), 0);
  const rubricATotal = RUBRIC_A.reduce((s, r) => s + r.marks, 0);
  const rubricBTotal = RUBRIC_B.reduce((s, r) => s + r.marks, 0);
  const rubricCTotal = RUBRIC_C.reduce((s, r) => s + r.marks, 0);

  return (
    <div className="space-y-8 print-container">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 font-mono mb-1">
            UG26AI1101 · Semester 1 · 14 Weeks · Total Marks: 40
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            PBL Deliverables, Rubrics & Declaration
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            GM University — AI Tool Ecosystem for Smart Campus Management (P. B. Road, Davanagere – 577 006).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <a
            href="/assets/aistudio/AI_PBL_736be4be.pdf"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View PBL Brief (PDF)
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-maroon-800 hover:bg-maroon-900 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Declaration
          </button>
        </div>
      </div>

      {/* Individual Contribution Declaration */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Individual Contribution Declaration</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Maximum 4 students per group. Edit fields directly before printing for submission.
            </p>
          </div>
          <span
            className={`text-xs font-mono font-semibold tabular-nums ${
              totalPct === 100 ? 'text-emerald-800' : 'text-amber-800'
            }`}
          >
            Total: {totalPct}% {totalPct === 100 ? '(Balanced)' : '(Target: 100%)'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3 min-w-[180px]">Name & USN</th>
                <th className="px-4 py-3 min-w-[180px]">Role</th>
                <th className="px-4 py-3 min-w-[240px]">Contribution</th>
                <th className="px-4 py-3 w-[100px] text-right">% Share</th>
                <th className="px-4 py-3 min-w-[130px]">Signature</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {team.map((member) => (
                <tr key={member.id}>
                  <td className="px-4 py-3 space-y-1">
                    <input
                      aria-label="Member name"
                      value={member.name}
                      onChange={(e) => onUpdateMember(member.id, { name: e.target.value })}
                      className="w-full px-2 py-1 text-sm font-medium text-slate-900 border border-transparent hover:border-slate-200 focus:border-maroon-700 rounded outline-none"
                    />
                    <input
                      aria-label="Member USN"
                      value={member.usn}
                      onChange={(e) => onUpdateMember(member.id, { usn: e.target.value })}
                      className="w-full px-2 py-0.5 text-xs font-mono text-slate-500 border border-transparent hover:border-slate-200 focus:border-maroon-700 rounded outline-none"
                    />
                  </td>
                  <td className="px-4 py-3 align-top">
                    <input
                      aria-label="Member role"
                      value={member.role}
                      onChange={(e) => onUpdateMember(member.id, { role: e.target.value })}
                      className="w-full px-2 py-1 text-xs text-slate-700 border border-transparent hover:border-slate-200 focus:border-maroon-700 rounded outline-none"
                    />
                  </td>
                  <td className="px-4 py-3 align-top">
                    <textarea
                      aria-label="Member contribution"
                      rows={2}
                      value={member.contribution}
                      onChange={(e) => onUpdateMember(member.id, { contribution: e.target.value })}
                      className="w-full px-2 py-1 text-xs text-slate-600 border border-transparent hover:border-slate-200 focus:border-maroon-700 rounded outline-none resize-none"
                    />
                  </td>
                  <td className="px-4 py-3 align-top text-right">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      aria-label="Percentage contribution"
                      value={member.percentage}
                      onChange={(e) =>
                        onUpdateMember(member.id, {
                          percentage: Math.min(100, Math.max(0, Number(e.target.value))),
                        })
                      }
                      className="w-16 px-2 py-1 text-right text-sm font-mono tabular-nums text-slate-900 border border-slate-200 focus:border-maroon-700 rounded outline-none"
                    />
                  </td>
                  <td className="px-4 py-3 align-top">
                    <input
                      aria-label="Member signature"
                      placeholder="Sign / Initials"
                      value={member.signature}
                      onChange={(e) => onUpdateMember(member.id, { signature: e.target.value })}
                      className="w-full px-2 py-1 text-xs italic text-slate-700 border-b border-slate-300 focus:border-maroon-700 outline-none"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Evaluation Rubrics (40 Marks) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              A. Project Development ({rubricATotal} Marks)
            </h2>
          </div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Component</th>
                <th className="px-4 py-2.5 text-center">CO</th>
                <th className="px-4 py-2.5 text-center">BL</th>
                <th className="px-4 py-2.5 text-right">Marks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RUBRIC_A.map((r) => (
                <tr key={r.component}>
                  <td className="px-4 py-2.5 text-slate-700">{r.component}</td>
                  <td className="px-4 py-2.5 text-center font-mono text-xs text-slate-500">{r.co}</td>
                  <td className="px-4 py-2.5 text-center font-mono text-xs text-slate-500">{r.bl}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">{r.marks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                B. Demonstration & Viva ({rubricBTotal} Marks)
              </h2>
            </div>
            <table className="w-full text-sm text-left">
              <tbody className="divide-y divide-slate-100">
                {RUBRIC_B.map((r) => (
                  <tr key={r.component}>
                    <td className="px-4 py-2.5 text-slate-700">{r.component}</td>
                    <td className="px-4 py-2.5 text-center font-mono text-xs text-slate-500">{r.co} · {r.bl}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">{r.marks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                C. Individual Contribution ({rubricCTotal} Marks)
              </h2>
            </div>
            <table className="w-full text-sm text-left">
              <tbody className="divide-y divide-slate-100">
                {RUBRIC_C.map((r) => (
                  <tr key={r.criteria}>
                    <td className="px-4 py-2.5 text-slate-700">{r.criteria}</td>
                    <td className="px-4 py-2.5 text-center font-mono text-xs text-slate-500">{r.co} · {r.bl}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">{r.marks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Timeline & Report Structure */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">14-Week PBL Timeline</h2>
          <div className="divide-y divide-slate-100">
            {PBL_TIMELINE.map((item) => (
              <div key={item.week} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-xs font-semibold text-maroon-800 w-16 shrink-0">
                    Wk {item.week}
                  </span>
                  <span className="text-slate-800">{item.activity}</span>
                </div>
                <span className="text-xs text-slate-500 shrink-0">{item.phase}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Project Report Outline
          </h2>
          <p className="text-xs text-slate-500 mb-4">Maximum 12 A4 pages, sections in order:</p>
          <ol className="divide-y divide-slate-100 text-sm text-slate-700">
            {REPORT_SECTIONS.map((sec) => (
              <li key={sec} className="py-2">{sec}</li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
