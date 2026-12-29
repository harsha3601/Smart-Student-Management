import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, Plus } from 'lucide-react';
import type { ErpRole, PublicUser, UniversityConfig } from '../../../server/erpTypes';
import { downloadCsvFromApi, erpFetch, formatINR } from '../api';

type AdminTab = 'analytics' | 'users' | 'departments' | 'fees' | 'requests' | 'branding';

interface AdminPayload {
  config: UniversityConfig;
  users: PublicUser[];
  departments: Array<{ id: string; code: string; name: string; hodName: string; block: string }>;
  subjects: Array<{ id: string; code: string; name: string; credits: number }>;
  serviceRequests: Array<{
    id: string;
    userName: string;
    type: string;
    title: string;
    description: string;
    status: string;
    createdAt: string;
    adminNote?: string;
    meta?: Record<string, string>;
  }>;
  analytics: {
    totalCollected: number;
    totalPending: number;
    avgAttendance: number;
    studentCount: number;
    facultyCount: number;
  };
}

export function AdminConsole({
  initialTab,
  onConfigUpdated,
}: {
  initialTab?: string;
  onConfigUpdated: (cfg: UniversityConfig) => void;
}) {
  const [tab, setTab] = useState<AdminTab>(
    (['analytics', 'users', 'departments', 'fees', 'requests', 'branding'].includes(initialTab || '')
      ? initialTab
      : 'analytics') as AdminTab
  );
  const [data, setData] = useState<AdminPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [newUser, setNewUser] = useState({ name: '', universityId: '', email: '', phone: '', role: 'student' as ErpRole, departmentId: 'dept-cs', semester: 1 });
  const [newDept, setNewDept] = useState({ code: '', name: '', hodName: '', block: 'Block D' });
  const [newFee, setNewFee] = useState({ studentId: 'usr-stu-1', category: 'University Charges', title: '', amount: 2500, dueDate: '2027-01-25' });
  const [cfgForm, setCfgForm] = useState<UniversityConfig | null>(null);
  const [reqFilter, setReqFilter] = useState<'all' | 'Student Feedback' | 'Grievance' | 'other'>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialTab && ['analytics', 'users', 'departments', 'fees', 'requests', 'branding'].includes(initialTab)) {
      setTab(initialTab as AdminTab);
    }
  }, [initialTab]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await erpFetch<AdminPayload>('/admin/overview');
      setData(res);
      setCfgForm(res.config);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !data) {
    return <div className="h-56 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />;
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'analytics', label: 'Analytics & Export' },
    { id: 'users', label: 'Users & Roles' },
    { id: 'departments', label: 'Departments' },
    { id: 'fees', label: 'Fee Management' },
    { id: 'requests', label: 'Approvals' },
    { id: 'branding', label: 'University Setup' },
  ];

  const totalFees = Math.max(1, data.analytics.totalCollected + data.analytics.totalPending);
  const collectedPct = Math.round((data.analytics.totalCollected / totalFees) * 100);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Administrator Console</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Control users, permissions, departments, fee billing, approvals, analytics, and university branding.
        </p>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setNotice(null);
              setError(null);
            }}
            className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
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

      {tab === 'analytics' && (
        <div className="space-y-5">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Students</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">{data.analytics.studentCount}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Faculty</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">{data.analytics.facultyCount}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Mean Attendance</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">{data.analytics.avgAttendance}%</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Collection Rate</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-700 dark:text-emerald-400">
                {collectedPct}%
              </p>
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold">Fee Collection Breakdown</h2>
            <div className="h-4 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
              <div className="h-full bg-brand-700" style={{ width: `${collectedPct}%` }} />
              <div className="h-full bg-amber-500" style={{ width: `${100 - collectedPct}%` }} />
            </div>
            <div className="flex flex-wrap justify-between text-xs font-mono tabular-nums gap-2">
              <span className="text-brand-700 dark:text-blue-400">Collected: {formatINR(data.analytics.totalCollected)}</span>
              <span className="text-amber-700 dark:text-amber-400">Pending: {formatINR(data.analytics.totalPending)}</span>
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Export Reports (CSV)</h2>
              <p className="text-xs text-slate-500 mt-0.5">Download institutional snapshots for audits and spreadsheets.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadCsvFromApi('/admin/export/students', 'unisphere-students.csv')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Students CSV
              </button>
              <button
                type="button"
                onClick={() => downloadCsvFromApi('/admin/export/payments', 'unisphere-payments.csv')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Payments CSV
              </button>
            </div>
          </section>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              try {
                await erpFetch('/admin/users', { method: 'POST', body: JSON.stringify(newUser) });
                setNewUser({ ...newUser, name: '', universityId: '', email: '', phone: '' });
                setNotice('New user created.');
                load();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Unable to add user.');
              }
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-brand-700" /> Add Student / Faculty / Admin
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input required placeholder="Full Name" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className="min-h-[40px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input required placeholder="University ID" value={newUser.universityId} onChange={(e) => setNewUser({ ...newUser, universityId: e.target.value })} className="min-h-[40px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input required type="email" placeholder="Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="min-h-[40px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as ErpRole })} className="min-h-[40px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                <option value="admin">Admin</option>
              </select>
              <button type="submit" className="min-h-[40px] text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer">
                Add User
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Name & Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-mono text-xs">{u.universityId}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{u.name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs capitalize font-medium">{u.role}</td>
                      <td className={`px-4 py-3 text-xs font-semibold ${u.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                        {u.active ? 'Active' : 'Suspended'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await erpFetch(`/admin/users/${u.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ active: !u.active }),
                            });
                            load();
                          }}
                          className="text-xs font-medium text-brand-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {u.active ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'departments' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await erpFetch('/admin/departments', { method: 'POST', body: JSON.stringify(newDept) });
              setNewDept({ code: '', name: '', hodName: '', block: 'Block D' });
              setNotice('Department added.');
              load();
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3"
          >
            <input required placeholder="Code (ME)" value={newDept.code} onChange={(e) => setNewDept({ ...newDept, code: e.target.value })} className="min-h-[40px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input required placeholder="Department Name" value={newDept.name} onChange={(e) => setNewDept({ ...newDept, name: e.target.value })} className="sm:col-span-2 min-h-[40px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input placeholder="HOD Name" value={newDept.hodName} onChange={(e) => setNewDept({ ...newDept, hodName: e.target.value })} className="min-h-[40px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <button type="submit" className="min-h-[40px] text-xs font-semibold text-white bg-brand-700 rounded-xl cursor-pointer">
              Add Dept
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.departments.map((d) => (
              <div key={d.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <p className="text-xs font-mono text-brand-700 dark:text-blue-400">{d.code} · {d.block}</p>
                <h3 className="text-sm font-semibold mt-1">{d.name}</h3>
                <p className="text-xs text-slate-500 mt-1">HOD: {d.hodName}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'fees' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await erpFetch('/admin/fees', { method: 'POST', body: JSON.stringify(newFee) });
            setNewFee({ ...newFee, title: '' });
            setNotice('Fee charge assigned to student account.');
            load();
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 max-w-2xl"
        >
          <h2 className="text-base font-semibold">Assign New Fee Charge</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={newFee.studentId} onChange={(e) => setNewFee({ ...newFee, studentId: e.target.value })} className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {data.users.filter((u) => u.role === 'student').map((s) => (
                <option key={s.id} value={s.id}>{s.universityId} — {s.name}</option>
              ))}
            </select>
            <select value={newFee.category} onChange={(e) => setNewFee({ ...newFee, category: e.target.value })} className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option>Tuition</option>
              <option>Examination</option>
              <option>Hostel</option>
              <option>Transport</option>
              <option>University Charges</option>
            </select>
          </div>
          <input required placeholder="Fee Title (e.g. Lab Caution Deposit)" value={newFee.title} onChange={(e) => setNewFee({ ...newFee, title: e.target.value })} className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <div className="grid grid-cols-2 gap-3">
            <input required type="number" min={100} value={newFee.amount} onChange={(e) => setNewFee({ ...newFee, amount: Number(e.target.value) })} className="min-h-[42px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input required type="date" value={newFee.dueDate} onChange={(e) => setNewFee({ ...newFee, dueDate: e.target.value })} className="min-h-[42px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <button type="submit" className="min-h-[44px] px-6 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer">
            Assign Charge
          </button>
        </form>
      )}

      {tab === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'all', label: 'All' },
              { id: 'Grievance', label: 'Grievances' },
              { id: 'Student Feedback', label: 'Feedback' },
              { id: 'other', label: 'Certificates & Leave' },
            ] as const).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReqFilter(f.id)}
                className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                  reqFilter === f.id
                    ? 'bg-brand-700 border-brand-700 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
            {data.serviceRequests
              .filter((r) => {
                if (reqFilter === 'all') return true;
                if (reqFilter === 'other') {
                  return r.type !== 'Grievance' && r.type !== 'Student Feedback';
                }
                return r.type === reqFilter;
              })
              .map((r) => (
                <div key={r.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{r.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {r.meta?.ticketNo ? <span className="font-mono font-semibold text-brand-700 dark:text-blue-400 mr-1.5">{r.meta.ticketNo}</span> : null}
                        {r.userName} · {r.type}
                        {r.meta?.category ? ` · ${r.meta.category}` : ''}
                        {r.meta?.priority ? ` · Priority: ${r.meta.priority}` : ''}
                        {r.meta?.rating ? ` · Rating: ${r.meta.rating}/5` : ''}
                        {' · '}
                        <span className="font-mono">{r.createdAt}</span>
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{r.description}</p>
                      {r.adminNote && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                          Note: {r.adminNote}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-brand-700 dark:text-blue-400 shrink-0">
                      {r.status}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      placeholder="Optional response / resolution note..."
                      value={noteDrafts[r.id] || ''}
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      className="flex-1 min-h-[38px] px-3 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await erpFetch(`/services/request/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              status: 'In Review',
                              adminNote: noteDrafts[r.id]?.trim() || 'Assigned for review.',
                            }),
                          });
                          setNoteDrafts((prev) => ({ ...prev, [r.id]: '' }));
                          setNotice('Marked as In Review.');
                          load();
                        }}
                        className="min-h-[36px] px-3 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                      >
                        In Review
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const isGrievanceOrFb = r.type === 'Grievance' || r.type === 'Student Feedback';
                          await erpFetch(`/services/request/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              status: isGrievanceOrFb ? 'Resolved' : 'Approved',
                              adminNote:
                                noteDrafts[r.id]?.trim() ||
                                (isGrievanceOrFb ? 'Resolved by administration.' : 'Approved by administration.'),
                            }),
                          });
                          setNoteDrafts((prev) => ({ ...prev, [r.id]: '' }));
                          setNotice(isGrievanceOrFb ? 'Marked as Resolved.' : 'Request approved.');
                          load();
                        }}
                        className="min-h-[36px] px-3 text-xs font-semibold text-white bg-emerald-600 rounded-lg cursor-pointer"
                      >
                        {r.type === 'Grievance' || r.type === 'Student Feedback' ? 'Resolve' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await erpFetch(`/services/request/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              status: 'Rejected',
                              adminNote: noteDrafts[r.id]?.trim() || 'Contact academic office.',
                            }),
                          });
                          setNoteDrafts((prev) => ({ ...prev, [r.id]: '' }));
                          setNotice('Request closed/rejected.');
                          load();
                        }}
                        className="min-h-[36px] px-3 text-xs font-semibold text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 rounded-lg cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === 'branding' && cfgForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await erpFetch<{ config: UniversityConfig }>('/admin/config', {
              method: 'PATCH',
              body: JSON.stringify(cfgForm),
            });
            onConfigUpdated(res.config);
            setNotice('University branding & configuration saved.');
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 max-w-2xl"
        >
          <h2 className="text-base font-semibold">Configurable University Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="block mb-1">University Name</span>
              <input value={cfgForm.name} onChange={(e) => setCfgForm({ ...cfgForm, name: e.target.value })} className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="block mb-1">App Name</span>
              <input value={cfgForm.shortName} onChange={(e) => setCfgForm({ ...cfgForm, shortName: e.target.value })} className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="block mb-1">Academic Year</span>
              <input value={cfgForm.academicYear} onChange={(e) => setCfgForm({ ...cfgForm, academicYear: e.target.value })} className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="block mb-1">Minimum Attendance (%)</span>
              <input type="number" min={50} max={95} value={cfgForm.minAttendancePct} onChange={(e) => setCfgForm({ ...cfgForm, minAttendancePct: Number(e.target.value) })} className="w-full min-h-[42px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </label>
          </div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="block mb-1">Campus Address</span>
            <input value={cfgForm.campusAddress} onChange={(e) => setCfgForm({ ...cfgForm, campusAddress: e.target.value })} className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </label>
          <button type="submit" className="min-h-[44px] px-6 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer">
            Save University Config
          </button>
        </form>
      )}
    </div>
  );
}
