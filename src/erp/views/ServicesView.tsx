import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Bus, CheckCircle2, Phone, Search, Utensils } from 'lucide-react';
import type { PublicUser, UniversityConfig } from '../../../server/erpTypes';
import { erpFetch, formatINR } from '../api';
import { FeedbackGrievanceView } from './FeedbackGrievanceView';

type ServicesTab = 'idcard' | 'requests' | 'feedback' | 'directory' | 'library' | 'hostel' | 'transport';

interface ServicesViewProps {
  user: PublicUser;
  config: UniversityConfig;
  initialTab?: string;
}

interface ServicesPayload {
  requests: Array<{
    id: string;
    type: string;
    title: string;
    description: string;
    status: string;
    createdAt: string;
    adminNote?: string;
    userName?: string;
  }>;
  directory: Array<{ name: string; role: string; department: string; email: string; phone: string }>;
  libraryBooks: Array<{
    id: string;
    isbn: string;
    title: string;
    author: string;
    category: string;
    format: 'Physical' | 'E-Book';
    totalCopies: number;
    availableCopies: number;
    shelfLocation: string;
  }>;
  libraryLoans: Array<{
    id: string;
    borrowedAt: string;
    dueDate: string;
    status: string;
    fineAmount: number;
    book?: { title: string; author: string; format: string };
  }>;
  hostel: {
    block: string;
    roomNumber: string;
    roomType: string;
    wardenName: string;
    wardenPhone: string;
    annualFee: number;
    feeStatus: string;
    roommates: string[];
    announcements: string[];
    messMenu: Array<{ day: string; breakfast: string; lunch: string; dinner: string }>;
  };
  transportRoutes: Array<{
    id: string;
    routeCode: string;
    name: string;
    driverName: string;
    driverPhone: string;
    vehicleNo: string;
    annualFee: number;
    status: string;
    currentStopIndex: number;
    stops: Array<{ name: string; time: string }>;
    announcement?: string;
  }>;
}

export function ServicesView({ user, config, initialTab }: ServicesViewProps) {
  const [tab, setTab] = useState<ServicesTab>(
    (['idcard', 'requests', 'feedback', 'directory', 'library', 'hostel', 'transport'].includes(initialTab || '')
      ? initialTab
      : 'idcard') as ServicesTab
  );
  const [data, setData] = useState<ServicesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [bookSearch, setBookSearch] = useState('');
  const [reqType, setReqType] = useState('Bonafide Certificate');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');

  useEffect(() => {
    if (
      initialTab &&
      ['idcard', 'requests', 'feedback', 'directory', 'library', 'hostel', 'transport'].includes(initialTab)
    ) {
      setTab(initialTab as ServicesTab);
    }
  }, [initialTab]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await erpFetch<ServicesPayload>('/services');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campus services.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await erpFetch('/services/request', {
        method: 'POST',
        body: JSON.stringify({ type: reqType, title: reqTitle, description: reqDesc }),
      });
      setReqTitle('');
      setReqDesc('');
      setNotice(`${reqType} submitted successfully.`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  if (loading || !data) {
    return <div className="h-56 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />;
  }

  const tabs: Array<{ id: ServicesTab; label: string }> = [
    { id: 'idcard', label: 'ID Card' },
    { id: 'requests', label: 'Services' },
    { id: 'feedback', label: 'Feedback & Grievance' },
    { id: 'library', label: 'Library' },
    { id: 'hostel', label: 'Hostel' },
    { id: 'transport', label: 'Transport' },
    { id: 'directory', label: 'Directory' },
  ];

  const filteredBooks = data.libraryBooks.filter((b) => {
    const q = bookSearch.trim().toLowerCase();
    return (
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q)
    );
  });

  const totalFine = data.libraryLoans.reduce((s, l) => s + (l.status !== 'Returned' ? l.fineAmount : 0), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Campus Services</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Digital ID card, certificates, library catalog, hostel residence, bus routes, and contact directory.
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

      {/* DIGITAL ID CARD */}
      {tab === 'idcard' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
          <div className="bg-brand-700 text-white rounded-3xl p-6 flex flex-col justify-between min-h-[240px]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-blue-100 uppercase tracking-wide font-semibold">Digital Campus ID</p>
                <h2 className="text-lg font-bold mt-0.5">{config.name}</h2>
              </div>
              <span className="font-mono text-xs bg-white/15 px-2.5 py-1 rounded-lg capitalize">
                {user.role}
              </span>
            </div>

            <div className="flex items-center gap-4 my-4">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="w-16 h-16 rounded-2xl object-cover border-2 border-white/40" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center font-bold text-xl">
                  {user.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                </div>
              )}
              <div>
                <p className="text-lg font-bold">{user.name}</p>
                <p className="text-xs font-mono text-blue-100">{user.universityId}</p>
                <p className="text-xs text-blue-100 mt-0.5">{user.program || user.designation}</p>
              </div>
            </div>

            <div className="text-xs text-blue-100 flex justify-between border-t border-white/20 pt-3 font-mono">
              <span>Valid: {config.academicYear.split(' ')[0]}</span>
              <span>Blood: {user.bloodGroup || 'O+'}</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-between min-h-[240px]">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-white text-sm">Emergency & Verification</p>
                <p>Phone: <span className="font-mono">{user.phone}</span></p>
                <p>Email: {user.email}</p>
                <p>Address: {user.address || config.campusAddress}</p>
              </div>
              {/* Crisp inline QR visual */}
              <svg width="72" height="72" viewBox="0 0 36 36" className="shrink-0 bg-white p-1 rounded-lg border border-slate-200" aria-label="Verification code">
                <rect x="2" y="2" width="10" height="10" fill="#0f172a" />
                <rect x="4" y="4" width="6" height="6" fill="#fff" />
                <rect x="5" y="5" width="4" height="4" fill="#0f172a" />
                <rect x="24" y="2" width="10" height="10" fill="#0f172a" />
                <rect x="26" y="4" width="6" height="6" fill="#fff" />
                <rect x="27" y="5" width="4" height="4" fill="#0f172a" />
                <rect x="2" y="24" width="10" height="10" fill="#0f172a" />
                <rect x="4" y="26" width="6" height="6" fill="#fff" />
                <rect x="5" y="27" width="4" height="4" fill="#0f172a" />
                <rect x="15" y="5" width="3" height="3" fill="#0f172a" />
                <rect x="15" y="15" width="6" height="6" fill="#1d4ed8" />
                <rect x="24" y="16" width="4" height="4" fill="#0f172a" />
                <rect x="16" y="26" width="6" height="3" fill="#0f172a" />
                <rect x="26" y="26" width="6" height="6" fill="#0f172a" />
              </svg>
            </div>
            <p className="text-xs text-slate-500 pt-4 border-t border-slate-100 dark:border-slate-800">
              Helpline: {config.helplinePhone} · {config.helplineEmail}
            </p>
          </div>
        </div>
      )}

      {/* REQUESTS (Bonafide, Leave, Grievance, Helpdesk, Feedback) */}
      {tab === 'requests' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={submitRequest}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5"
          >
            <h2 className="text-base font-semibold">New Service Request</h2>
            <select
              value={reqType}
              onChange={(e) => setReqType(e.target.value)}
              className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option>Bonafide Certificate</option>
              <option>Leave Application</option>
              <option>Document Request</option>
              <option>Grievance</option>
              <option>Helpdesk</option>
              <option>Student Feedback</option>
              <option>Hostel Complaint</option>
              <option>Hostel Leave</option>
            </select>
            <input
              required
              placeholder="Subject / Short title"
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <textarea
              required
              rows={4}
              placeholder="Explain your request clearly..."
              value={reqDesc}
              onChange={(e) => setReqDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer"
            >
              Submit Application
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="text-base font-semibold mb-3">Application Tracker ({data.requests.length})</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.requests.map((r) => (
                <div key={r.id} className="py-3.5 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{r.title}</p>
                      <p className="text-xs text-slate-500">
                        {r.type} · <span className="font-mono">{r.createdAt}</span>
                        {r.userName ? ` · ${r.userName}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-brand-700 dark:text-blue-400 shrink-0">
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{r.description}</p>
                  {r.adminNote && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">Note: {r.adminNote}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* FEEDBACK & GRIEVANCE */}
      {tab === 'feedback' && (
        <FeedbackGrievanceView user={user} config={config} embedded />
      )}

      {/* LIBRARY */}
      {tab === 'library' && (
        <div className="space-y-5">
          {data.libraryLoans.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">My Borrowings & Reservations</h2>
                <span className="text-xs font-mono font-semibold text-amber-700 dark:text-amber-400">
                  Accrued Fine: {formatINR(totalFine)}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.libraryLoans.map((loan) => (
                  <div key={loan.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{loan.book?.title || 'Book'}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {loan.status} · Due {loan.dueDate} {loan.fineAmount > 0 ? `· Fine ${formatINR(loan.fineAmount)}` : ''}
                      </p>
                    </div>
                    {loan.status !== 'Returned' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await erpFetch(`/library/loans/${loan.id}/return`, { method: 'POST' });
                          setNotice('Book marked as returned.');
                          load();
                        }}
                        className="min-h-[36px] px-3 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                      >
                        Return
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Search books, authors, or topics..."
              className="w-full min-h-[44px] pl-10 pr-4 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBooks.map((b) => (
              <div
                key={b.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" /> {b.format}
                    </span>
                    <span className="font-mono">{b.category}</span>
                  </div>
                  <h3 className="text-sm font-semibold">{b.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{b.author}</p>
                  <p className="text-xs font-mono text-slate-500 mt-2">
                    {b.shelfLocation} · {b.format === 'E-Book' ? 'Unlimited access' : `${b.availableCopies}/${b.totalCopies} available`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await erpFetch<{ action: string }>(`/library/${b.id}/borrow`, { method: 'POST' });
                    setNotice(`${b.title}: ${res.action}.`);
                    load();
                  }}
                  className="min-h-[40px] w-full text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer"
                >
                  {b.format === 'E-Book' ? 'Access E-Book' : b.availableCopies > 0 ? 'Borrow Copy' : 'Reserve'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HOSTEL */}
      {tab === 'hostel' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Allocated Room</p>
              <p className="text-xl font-bold font-mono mt-1">{data.hostel.roomNumber}</p>
              <p className="text-xs text-slate-500 mt-0.5">{data.hostel.block}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Warden Contact</p>
              <p className="text-sm font-semibold mt-1">{data.hostel.wardenName}</p>
              <p className="text-xs font-mono text-slate-500 mt-0.5">{data.hostel.wardenPhone}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Hostel Annual Fee</p>
              <p className="text-xl font-bold font-mono mt-1">{formatINR(data.hostel.annualFee)}</p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">{data.hostel.feeStatus}</p>
            </div>
          </div>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="text-base font-semibold mb-2">Hostel Notices</h2>
            <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              {data.hostel.announcements.map((a) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
            <p className="text-xs text-slate-500 mt-3">Roommate: {data.hostel.roommates.join(', ')}</p>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <Utensils className="w-4 h-4 text-brand-700" />
              <h2 className="text-base font-semibold">Weekly Mess Menu</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Day</th>
                    <th className="px-4 py-3">Breakfast</th>
                    <th className="px-4 py-3">Lunch</th>
                    <th className="px-4 py-3">Dinner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.hostel.messMenu.map((m) => (
                    <tr key={m.day}>
                      <td className="px-4 py-3 font-semibold">{m.day}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{m.breakfast}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{m.lunch}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{m.dinner}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TRANSPORT */}
      {tab === 'transport' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {data.transportRoutes.map((rt) => (
            <article
              key={rt.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-brand-700 dark:text-blue-400 inline-flex items-center gap-1.5">
                    <Bus className="w-3.5 h-3.5" /> Route {rt.routeCode} · {rt.vehicleNo}
                  </p>
                  <h2 className="text-base font-semibold mt-0.5">{rt.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Driver: {rt.driverName} · <span className="font-mono">{rt.driverPhone}</span>
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    rt.status === 'On Time' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {rt.status}
                </span>
              </div>

              <ol className="space-y-2.5 pl-1">
                {rt.stops.map((st, idx) => {
                  const passed = idx < rt.currentStopIndex;
                  const current = idx === rt.currentStopIndex;
                  return (
                    <li key={st.name} className="flex items-center justify-between text-xs sm:text-sm">
                      <span className={`font-medium ${current ? 'text-brand-700 dark:text-blue-400 font-bold' : passed ? 'text-slate-400' : ''}`}>
                        {current ? '→ ' : passed ? '✓ ' : '○ '}
                        {st.name}
                        {current ? ' (Current stop)' : ''}
                      </span>
                      <span className="font-mono text-xs text-slate-500">{st.time}</span>
                    </li>
                  );
                })}
              </ol>

              {rt.announcement && (
                <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                  {rt.announcement}
                </p>
              )}
              <p className="text-xs text-slate-500 font-mono">Annual Pass Fee: {formatINR(rt.annualFee)}</p>
            </article>
          ))}
        </div>
      )}

      {/* DIRECTORY */}
      {tab === 'directory' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.directory.map((person) => (
            <div
              key={person.email}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-1.5"
            >
              <h3 className="text-sm font-semibold">{person.name}</h3>
              <p className="text-xs text-brand-700 dark:text-blue-400">{person.role}</p>
              <p className="text-xs text-slate-500">{person.department}</p>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400 pt-2">{person.email}</p>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400 inline-flex items-center gap-1.5">
                <Phone className="w-3 h-3" /> {person.phone}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
