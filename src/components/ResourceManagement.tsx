import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type { CampusResource, ResourceStatus, ResourceType } from '../types';

interface ResourceManagementProps {
  resources: CampusResource[];
  onAdd: (resource: CampusResource) => void;
  onUpdateStatus: (id: string, status: ResourceStatus, bookedBy?: string) => void;
  onDelete: (id: string) => void;
}

export function ResourceManagement({
  resources,
  onAdd,
  onUpdateStatus,
  onDelete,
}: ResourceManagementProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    code: '',
    name: '',
    type: 'Classroom' as ResourceType,
    building: 'Academic Block B',
    capacityOrUnits: '60 Seats · Projector',
    nextSlot: 'Open now',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources.filter((r) => {
      const matchType = typeFilter === 'All' || r.type === typeFilter;
      const matchQ =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.building.toLowerCase().includes(q);
      return matchType && matchQ;
    });
  }, [resources, search, typeFilter]);

  const counts = {
    available: resources.filter((r) => r.status === 'Available').length,
    booked: resources.filter((r) => r.status === 'Booked').length,
    maintenance: resources.filter((r) => r.status === 'Maintenance').length,
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) return;
    onAdd({
      id: `res-${Date.now()}`,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      type: form.type,
      building: form.building.trim(),
      capacityOrUnits: form.capacityOrUnits.trim(),
      status: 'Available',
      nextSlot: form.nextSlot.trim() || 'Open now',
    });
    setShowAdd(false);
    setForm({ ...form, code: '', name: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Resource Management</h1>
          <p className="text-sm text-slate-600 mt-1">
            Track and reserve classrooms, computing labs, seminar halls, and shared equipment across campus.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-maroon-800 hover:bg-maroon-900 rounded-md whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Resource
        </button>
      </div>

      <section className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-emerald-800">Available</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-800">
            {counts.available}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Booked</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {counts.booked}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-amber-800">Maintenance</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-800">
            {counts.maintenance}
          </p>
        </div>
      </section>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-300 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Add Campus Resource</h2>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              placeholder="Code (e.g. LAB-AI-305)"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
            <input
              required
              placeholder="Resource Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as ResourceType })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option>Classroom</option>
              <option>Lab</option>
              <option>Hall</option>
              <option>Equipment</option>
            </select>
            <input
              placeholder="Building / Location"
              value={form.building}
              onChange={(e) => setForm({ ...form, building: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              placeholder="Capacity or Units"
              value={form.capacityOrUnits}
              onChange={(e) => setForm({ ...form, capacityOrUnits: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              placeholder="Next Available Slot"
              value={form.nextSlot}
              onChange={(e) => setForm({ ...form, nextSlot: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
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
              Save Resource
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search labs, rooms, codes, or buildings..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {['All', 'Classroom', 'Lab', 'Hall', 'Equipment'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Capacity / Units</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    No resources match your search criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((res) => (
                  <tr key={res.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {res.code}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{res.name}</p>
                      <p className="text-xs text-slate-500">{res.building}</p>
                      {res.bookedBy && (
                        <p className="text-xs text-slate-500 mt-0.5">Note: {res.bookedBy}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{res.type}</td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {res.capacityOrUnits}
                    </td>
                    <td
                      className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${
                        res.status === 'Available'
                          ? 'text-emerald-800'
                          : res.status === 'Maintenance'
                          ? 'text-amber-800'
                          : 'text-slate-800'
                      }`}
                    >
                      {res.status}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {res.status === 'Available' ? (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(res.id, 'Booked', 'Reserved via Smart Campus portal')}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-maroon-800 hover:bg-maroon-900 rounded cursor-pointer"
                          >
                            Book
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(res.id, 'Available', '')}
                            className="px-2.5 py-1 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded cursor-pointer"
                          >
                            Release
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStatus(
                              res.id,
                              res.status === 'Maintenance' ? 'Available' : 'Maintenance',
                              res.status === 'Maintenance' ? '' : 'Scheduled inspection'
                            )
                          }
                          className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          {res.status === 'Maintenance' ? 'Clear' : 'Service'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(res.id)}
                          className="text-slate-400 hover:text-red-700 cursor-pointer"
                          aria-label={`Delete ${res.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
