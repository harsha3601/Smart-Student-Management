import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Megaphone } from 'lucide-react';
import type { ErpRole, PublicUser } from '../../../server/erpTypes';
import { erpFetch } from '../api';

interface NotifDto {
  id: string;
  title: string;
  message: string;
  category: string;
  targetRole: string;
  createdBy: string;
  createdAt: string;
  isRead: boolean;
}

const CATEGORIES = [
  'All',
  'Academic',
  'Examination',
  'Attendance',
  'Fee',
  'Assignment',
  'Timetable',
  'Holiday',
  'Department',
  'Emergency',
];

export function NotificationsView({ user }: { user: PublicUser }) {
  const [items, setItems] = useState<NotifDto[]>([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('Academic');
  const [targetRole, setTargetRole] = useState<'all' | ErpRole>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await erpFetch<{ notifications: NotifDto[] }>('/notifications');
      setItems(res.notifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await erpFetch('/notifications', {
        method: 'POST',
        body: JSON.stringify({ title, message, category, targetRole }),
      });
      setTitle('');
      setMessage('');
      setNotice('Announcement published.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post announcement.');
    }
  };

  const visible = filter === 'All' ? items : items.filter((i) => i.category === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications & Announcements</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Academic notices, exam alerts, fee reminders, timetable changes, and emergency updates.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await erpFetch('/notifications/mark-all-read', { method: 'POST' });
            load();
          }}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          <CheckCheck className="w-4 h-4" />
          Mark all read
        </button>
      </div>

      {error && (
        <div className="p-3.5 text-sm rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 text-sm rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {user.role !== 'student' && (
        <form
          onSubmit={handleBroadcast}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold inline-flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-brand-700 dark:text-blue-400" />
            Broadcast Announcement
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Announcement Headline"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="sm:col-span-1 min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value as 'all' | ErpRole)}
              className="min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="all">All Users</option>
              <option value="student">Students Only</option>
              <option value="faculty">Faculty Only</option>
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              required
              placeholder="Message details..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="flex-1 min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="submit"
              className="min-h-[42px] px-5 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl cursor-pointer shrink-0"
            >
              Publish Notice
            </button>
          </div>
        </form>
      )}

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              filter === c
                ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {visible.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No announcements in this category.</p>
          ) : (
            visible.map((n) => (
              <article
                key={n.id}
                className={`p-5 flex items-start justify-between gap-4 ${
                  n.category === 'Emergency' ? 'bg-red-50/60 dark:bg-red-950/20' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    <Bell className="w-3.5 h-3.5 text-brand-700 dark:text-blue-400" />
                    <span className={`font-semibold ${n.category === 'Emergency' ? 'text-red-700 dark:text-red-400' : 'text-brand-700 dark:text-blue-400'}`}>
                      {n.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{n.createdBy}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{n.createdAt.slice(0, 10)}</span>
                    {!n.isRead && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-900 dark:text-white">Unread</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-sm sm:text-base font-semibold">{n.title}</h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {n.message}
                  </p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={async () => {
                      await erpFetch(`/notifications/${n.id}/read`, { method: 'POST' });
                      load();
                    }}
                    className="text-xs font-medium text-brand-700 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
