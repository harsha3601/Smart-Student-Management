import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { CampusEvent, EventCategory } from '../types';
import { postJson } from '../utils/api';
import { ErrorBanner } from './BrandMark';
import { MarkdownView } from './MarkdownView';

interface EventManagementProps {
  events: CampusEvent[];
  onAdd: (event: CampusEvent) => void;
  onToggleRegister: (id: string) => void;
  onUpdateAnnouncement: (id: string, draft: string) => void;
  onDelete: (id: string) => void;
}

const CATEGORIES: EventCategory[] = [
  'Workshop',
  'Symposium',
  'Hackathon',
  'Seminar',
  'Placement',
  'Cultural',
];

export function EventManagement({
  events,
  onAdd,
  onToggleRegister,
  onUpdateAnnouncement,
  onDelete,
}: EventManagementProps) {
  const [catFilter, setCatFilter] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    category: 'Workshop' as EventCategory,
    date: '2027-02-18',
    time: '10:00 AM – 12:30 PM',
    venue: 'Seminar Hall C-101',
    organizer: 'Department of AI & ML',
    capacity: 100,
    description: '',
  });

  const visible =
    catFilter === 'All' ? events : events.filter((e) => e.category === catFilter);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onAdd({
      id: `evt-${Date.now()}`,
      title: form.title.trim(),
      category: form.category,
      date: form.date,
      time: form.time.trim(),
      venue: form.venue.trim(),
      organizer: form.organizer.trim(),
      capacity: Math.max(10, Number(form.capacity) || 100),
      registered: 0,
      description: form.description.trim() || 'Campus event scheduled via GM University Smart Campus portal.',
      isRegisteredByUser: false,
    });
    setShowAdd(false);
    setForm({ ...form, title: '', description: '' });
  };

  const handleDraftAnnouncement = async (ev: CampusEvent) => {
    setError(null);
    setDraftingId(ev.id);
    try {
      const res = await postJson<{ content: string }>('/api/ai/content', {
        contentType: 'announcement',
        title: ev.title,
        audience: 'GM University Students & Faculty',
        tone: 'Clear & Encouraging',
        details: `Category: ${ev.category}\nDate: ${ev.date}\nTime: ${ev.time}\nVenue: ${ev.venue}\nOrganizer: ${ev.organizer}\nSeats: ${ev.capacity} total (${ev.capacity - ev.registered} remaining)\nOverview: ${ev.description}`,
      });
      onUpdateAnnouncement(ev.id, res.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to draft announcement.');
    } finally {
      setDraftingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Event Management</h1>
          <p className="text-sm text-slate-600 mt-1">
            Create campus schedules, track student registrations, and generate event announcements with AI.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-maroon-800 hover:bg-maroon-900 rounded-md whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New Event
        </button>
      </div>

      {error && <ErrorBanner message={error} />}

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-300 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Schedule New Campus Event</h2>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              placeholder="Event Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
            <input
              placeholder="Time Window"
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              placeholder="Venue"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="number"
              min={10}
              placeholder="Capacity"
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Brief event description and registration notes..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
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
              Publish Event
            </button>
          </div>
        </form>
      )}

      {/* Filter */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto w-fit max-w-full">
        {['All', ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
              catFilter === cat ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Events List */}
      <div className="space-y-4">
        {visible.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
            No events scheduled in this category.
          </div>
        ) : (
          visible.map((ev) => {
            const pctFull = Math.min(100, Math.round((ev.registered / Math.max(ev.capacity, 1)) * 100));
            return (
              <article key={ev.id} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <p className="text-xs text-slate-500">
                      <span className="font-medium text-maroon-800">{ev.category}</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono">{ev.date}</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span>{ev.time}</span>
                    </p>
                    <h2 className="text-lg font-semibold text-slate-900">{ev.title}</h2>
                    <p className="text-sm leading-relaxed text-slate-600">{ev.description}</p>
                    <p className="text-xs text-slate-500 pt-1">
                      Venue: <span className="text-slate-700">{ev.venue}</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      Organizer: <span className="text-slate-700">{ev.organizer}</span>
                    </p>
                  </div>

                  <div className="flex flex-col items-start md:items-end gap-2.5 shrink-0 min-w-[180px]">
                    <div className="w-full">
                      <div className="flex justify-between text-xs font-mono tabular-nums text-slate-600 mb-1">
                        <span>{ev.registered} / {ev.capacity}</span>
                        <span>{pctFull}% full</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-maroon-800 rounded-full" style={{ width: `${pctFull}%` }} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleRegister(ev.id)}
                        className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          ev.isRegisteredByUser
                            ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-maroon-800 text-white hover:bg-maroon-900'
                        }`}
                      >
                        {ev.isRegisteredByUser ? 'Registered (Cancel)' : 'Register'}
                      </button>
                      <button
                        type="button"
                        disabled={draftingId === ev.id}
                        onClick={() => handleDraftAnnouncement(ev)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                      >
                        {draftingId === ev.id ? 'Drafting...' : 'AI Announcement'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(ev.id)}
                        className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                        aria-label={`Delete ${ev.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {ev.announcementDraft && (
                  <div className="pt-4 border-t border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-semibold text-slate-800">AI-Drafted Event Announcement</p>
                      <button
                        type="button"
                        onClick={() => onUpdateAnnouncement(ev.id, '')}
                        className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Hide
                      </button>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                      <MarkdownView content={ev.announcementDraft} />
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
