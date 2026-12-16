import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpDown, Calendar, CheckCircle2, ChevronRight, CircleDashed, Clock, GripVertical, LayoutGrid, List, Plus, Search, Settings2, Users, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useUpdateProject } from '@workspace/api-client-react';
import { Link, useLocation } from 'wouter';
import { DeleteIconButton, DeleteProjectDialog, Dropdown, card, field, focus, initials, muted } from '@/components/app/AppShell';

/* ---------- Data contract: map your API objects into these shapes (see adapter note) ---------- */
export type BoardStatus = 'not_started' | 'in_progress' | 'completed';
export type BoardTask = {
  id: string | number; title: string; description?: string | null; status: BoardStatus;
  priority?: 'low' | 'medium' | 'high' | 'urgent'; assignee?: { name: string } | null; dueDate?: string | null; createdAt?: string;
};
export type BoardProject = {
  id: string | number; name: string; description?: string | null; status?: string;
  dueDate?: string | null; createdAt?: string | null; members?: { name: string }[];
};

const columns: { key: BoardStatus; label: string; icon: ReactNode }[] = [
  { key: 'not_started', label: 'Not started', icon: <CircleDashed size={18} /> },
  { key: 'in_progress', label: 'In progress', icon: <Clock size={18} /> },
  { key: 'completed', label: 'Completed', icon: <CheckCircle2 size={18} /> },
];
const statusOptions = columns.map(c => ({ value: c.key, label: c.label }));
const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
const prio: Record<string, string> = {
  urgent: 'bg-[var(--z-inv)] text-[var(--z-invfg)]',
  high: 'border border-[var(--z-fg)] text-[var(--z-fg)]',
  medium: 'bg-[var(--z-soft)] text-[var(--z-fg)]',
  low: 'border border-dashed border-[var(--z-line2)] text-[var(--z-muted)]',
};
const fmt = (iso: string) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return d.getHours() || d.getMinutes() ? `${date}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : date;
};
const Avatar = ({ name }: { name: string }) => (
  <span title={name} className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--z-line2)] bg-[var(--z-soft)] text-[10px] font-semibold text-[var(--z-fg)]">{initials(name)}</span>
);
const Pill = ({ p }: { p?: string }) => (p ? <span className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize ${prio[p]}`}>{p}</span> : null);

export function ProjectBoardView({ project, tasks, onAddTask, onStatusChange, onOpenTask, onSettings }: {
  project: BoardProject; tasks: BoardTask[];
  onAddTask: (status?: BoardStatus) => void;
  onStatusChange: (task: BoardTask, status: BoardStatus) => void;
  onOpenTask?: (task: BoardTask) => void;
  onSettings?: () => void;
}) {
  const [, setLocation] = useLocation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [view, setView] = useState<'board' | 'list'>('board');
  const [q, setQ] = useState('');
  const [who, setWho] = useState('all');
  const [sort, setSort] = useState('manual');
  const [dragId, setDragId] = useState<string | number | null>(null);
  const [over, setOver] = useState<BoardStatus | null>(null);

  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'completed').length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const members = project.members ?? [];

  const shown = useMemo(() => {
    const out = tasks.filter(t =>
      `${t.title} ${t.description ?? ''}`.toLowerCase().includes(q.toLowerCase()) && (who === 'all' || t.assignee?.name === who));
    if (sort === 'due') out.sort((a, b) => (a.dueDate ? +new Date(a.dueDate) : Infinity) - (b.dueDate ? +new Date(b.dueDate) : Infinity));
    if (sort === 'priority') out.sort((a, b) => (rank[a.priority ?? 'low'] ?? 3) - (rank[b.priority ?? 'low'] ?? 3));
    return out;
  }, [tasks, q, who, sort]);

  const due = (t: BoardTask) => {
    if (!t.dueDate) return null;
    const late = t.status !== 'completed' && new Date(t.dueDate) < new Date();
    return <span className={`text-xs ${late ? 'font-semibold' : muted}`}>{late ? 'Overdue · ' : ''}{fmt(t.dueDate)}</span>;
  };
  const statusDd = (t: BoardTask) => (
    <Dropdown sm full label={`Status of ${t.title}`} value={t.status} onChange={v => onStatusChange(t, v as BoardStatus)} options={statusOptions} />
  );

  return (
    <div className="space-y-5">
      <nav className={`flex items-center gap-2 text-sm ${muted}`} aria-label="Breadcrumb">
        <ArrowLeft size={15} /><Link href="/projects" className={`hover:underline ${focus}`}>Projects</Link>
        <ChevronRight size={14} /><span className="font-medium text-[var(--z-fg)]">{project.name}</span>
      </nav>

      {/* Header card */}
      <section className={`${card} overflow-hidden`}>
        <div className="p-5 sm:p-6 lg:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{project.name}</h2>
                <span className="rounded-full border border-[var(--z-fg)] px-3 py-1 text-xs font-medium capitalize">{project.status ?? 'Active'}</span>
              </div>
              {project.description && <p className={`mt-3 line-clamp-3 max-w-3xl text-sm leading-relaxed sm:line-clamp-none ${muted}`}>{project.description}</p>}
              <div className={`mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs ${muted}`}>
                {project.dueDate && <span className="flex items-center gap-2"><Calendar size={14} />Due {fmt(project.dueDate)}</span>}
                <span className="flex items-center gap-2"><Users size={14} />{members.length || 1} {members.length === 1 || !members.length ? 'collaborator' : 'collaborators'}</span>
                {project.createdAt && <span>Created {fmt(project.createdAt)}</span>}
              </div>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
              <div className="hidden -space-x-2 sm:flex">{members.slice(0, 4).map(m => <span key={m.name} className="rounded-full border-2 border-[var(--z-surface)]"><Avatar name={m.name} /></span>)}</div>
              <button onClick={() => (onSettings ? onSettings() : setShowSettings(true))} data-testid="button-project-settings" aria-label="Project settings" title="Project settings" className={`flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--z-line2)] text-sm font-medium hover:bg-[var(--z-soft)] sm:w-auto sm:px-4 ${focus}`}><Settings2 size={16} /><span className="hidden sm:inline">Settings</span></button>
              <DeleteIconButton onClick={() => setConfirmDelete(true)} />
              <button onClick={() => onAddTask()} data-testid="button-new-task" className={`order-first flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--z-inv)] px-5 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 sm:order-last sm:flex-none ${focus}`}><Plus size={16} />Add task</button>
            </div>
          </div>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-y divide-[var(--z-line)] border-t border-[var(--z-line)] lg:grid-cols-4 lg:divide-y-0">
          {[['Overall progress', `${pct}%`], ['Open tasks', total - done], ['Completed', done], ['Total tasks', total]].map(([l, v]) => (
            <div key={l} className="px-5 py-4 sm:px-6 sm:py-5 lg:px-8">
              <dd className="text-xl font-semibold tabular-nums sm:text-2xl">{v}</dd>
              <dt className={`mt-1 text-xs ${muted}`}>{l}</dt>
              {l === 'Overall progress' && <div className="mt-3 h-1 rounded-full bg-[var(--z-line)]"><div className="h-full rounded-full bg-[var(--z-fg)] transition-all duration-500" style={{ width: `${pct}%` }} /></div>}
            </div>
          ))}
        </dl>
      </section>

      {/* Toolbar */}
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
        <div role="tablist" className="col-span-2 flex rounded-xl border border-[var(--z-line)] bg-[var(--z-surface)] p-1 sm:col-auto">
          {([['board', 'Board', <LayoutGrid size={15} key="b" />], ['list', 'List', <List size={15} key="l" />]] as const).map(([k, l, i]) => (
            <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}
              className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm sm:flex-none ${focus} ${view === k ? 'bg-[var(--z-inv)] font-semibold text-[var(--z-invfg)]' : 'text-[var(--z-muted)] hover:text-[var(--z-fg)]'}`}>{i}{l}</button>
          ))}
        </div>
        <label className="relative col-span-2 min-w-[220px] sm:col-span-1 sm:flex-1">
          <Search size={16} className={`absolute left-4 top-1/2 -translate-y-1/2 ${muted}`} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search this project…"
            className={`h-12 w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] pl-10 pr-4 text-sm text-[var(--z-fg)] placeholder:text-[var(--z-muted)] ${focus}`} />
        </label>
        <div className="min-w-0"><Dropdown full label="Filter by assignee" icon={<Users size={16} />} value={who} onChange={setWho}
          options={[{ value: 'all', label: 'All assignees' }, ...members.map(m => ({ value: m.name, label: m.name }))]} /></div>
        <div className="min-w-0"><Dropdown full end label="Sort tasks" icon={<ArrowUpDown size={16} />} value={sort} onChange={setSort}
          options={[{ value: 'manual', label: 'Manual order' }, { value: 'due', label: 'Due date' }, { value: 'priority', label: 'Priority' }]} /></div>
      </div>

      {view === 'board' ? (
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-3 sm:-mx-5 sm:scroll-px-5 sm:px-5 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0">
          {columns.map(c => {
            const items = shown.filter(t => t.status === c.key);
            return (
              <section key={c.key} aria-label={c.label}
                onDragOver={e => { e.preventDefault(); setOver(c.key); }} onDragLeave={() => setOver(null)}
                onDrop={() => { const t = tasks.find(x => x.id === dragId); if (t && t.status !== c.key) onStatusChange(t, c.key); setDragId(null); setOver(null); }}
                className={`${card} flex min-h-[280px] w-[86%] shrink-0 snap-center flex-col p-4 transition sm:w-[calc(50%-0.5rem)] lg:min-h-[320px] lg:w-auto ${over === c.key ? 'border-[var(--z-fg)]' : ''}`}>
                <header className="flex items-center gap-3 px-2 py-2">
                  {c.icon}<h3 className="font-semibold">{c.label}</h3>
                  <span className="rounded-full bg-[var(--z-soft)] px-2 py-0.5 text-xs tabular-nums">{items.length}</span>
                  <button onClick={() => onAddTask(c.key)} aria-label={`Add task to ${c.label}`} className={`ml-auto grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--z-soft)] ${focus}`}><Plus size={16} /></button>
                </header>
                <div className="mt-2 flex-1 space-y-3">
                  {items.map(t => (
                    <article key={t.id} draggable onDragStart={() => setDragId(t.id)} onDragEnd={() => { setDragId(null); setOver(null); }}
                      className={`rounded-xl border border-[var(--z-line)] bg-[var(--z-surface)] p-4 ${dragId === t.id ? 'opacity-40' : ''}`}>
                      <div className="flex items-start gap-2">
                        <GripVertical size={15} className={`mt-0.5 shrink-0 cursor-grab ${muted}`} aria-hidden />
                        <button onClick={() => onOpenTask?.(t)} className={`min-w-0 flex-1 text-left text-sm font-semibold ${focus}`}>{t.title}</button>
                        <Pill p={t.priority} />
                      </div>
                      {t.description && <p className={`mt-2 line-clamp-2 text-xs ${muted}`}>{t.description}</p>}
                      <div className="mt-4 flex items-center justify-between gap-3">
                        {t.assignee ? <Avatar name={t.assignee.name} /> : <span />}{due(t)}
                      </div>
                      <div className="mt-3 border-t border-[var(--z-line)] pt-3">{statusDd(t)}</div>
                    </article>
                  ))}
                  <button onClick={() => onAddTask(c.key)} className={`flex h-11 w-full items-center gap-2 rounded-xl border border-dashed border-[var(--z-line2)] px-4 text-sm ${muted} hover:border-[var(--z-fg)] hover:text-[var(--z-fg)] ${focus}`}><Plus size={15} />Add task</button>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <div className="min-w-[860px]">
            <div className={`grid grid-cols-[2.2fr_1.2fr_.8fr_1fr_1fr] gap-4 border-b border-[var(--z-line)] px-6 py-4 text-[11px] font-medium uppercase tracking-wider ${muted}`}>
              <span>Task</span><span>Status</span><span>Priority</span><span>Assignee</span><span>Due date</span>
            </div>
            {shown.map(t => (
              <div key={t.id} className="grid grid-cols-[2.2fr_1.2fr_.8fr_1fr_1fr] items-center gap-4 border-b border-[var(--z-line)] px-6 py-4 last:border-0">
                <button onClick={() => onOpenTask?.(t)} className={`min-w-0 text-left ${focus}`}>
                  <div className="truncate text-sm font-semibold">{t.title}</div>
                  {t.description && <div className={`truncate text-xs ${muted}`}>{t.description}</div>}
                </button>
                <div>{statusDd(t)}</div>
                <div><Pill p={t.priority} /></div>
                <div className="flex items-center gap-2 text-sm">{t.assignee && <><Avatar name={t.assignee.name} />{t.assignee.name}</>}</div>
                <div>{due(t)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!shown.length && (
        <div className="grid place-items-center rounded-2xl border border-dashed border-[var(--z-line2)] px-6 py-14 text-center">
          <h3 className="font-semibold">{tasks.length ? 'No tasks match your filters' : 'No tasks yet'}</h3>
          <p className={`mt-1 text-sm ${muted}`}>{tasks.length ? 'Try a different search or assignee.' : 'Add the first task to get this project moving.'}</p>
        </div>
      )}
      {showSettings && <ProjectSettingsModal project={project} close={() => setShowSettings(false)} />}
      {confirmDelete && <DeleteProjectDialog project={project} taskCount={tasks.length} close={() => setConfirmDelete(false)} onDeleted={() => setLocation('/projects')} />}
    </div>
  );
}

const statusChoices = [
  { value: 'planning', label: 'Planning' }, { value: 'active', label: 'Active' },
  { value: 'on hold', label: 'On hold' }, { value: 'completed', label: 'Completed' },
];

function ProjectSettingsModal({ project, close }: { project: BoardProject; close: () => void }) {
  const qc = useQueryClient();
  const update = useUpdateProject();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? '');
  const [status, setStatus] = useState((project.status ?? 'active').toLowerCase());
  const [targetDate, setTargetDate] = useState(project.dueDate ? project.dueDate.slice(0, 10) : '');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const save = () => {
    if (!name.trim()) return setError('A project needs a name.');
    setError('');
    // Adjust this payload if your API expects different field names.
    const data = { name: name.trim(), description: description.trim(), status, targetDate: targetDate || undefined };
    update.mutate({ projectId: project.id, id: project.id, data } as any, {
      onSuccess: () => { qc.invalidateQueries(); close(); },
      onError: () => setError('We couldn’t save your changes. Please try again.'),
    });
  };

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-modal="true" aria-labelledby="ps-title"
        className="max-h-full w-full max-w-[640px] overflow-y-auto rounded-2xl border border-[var(--z-line)] bg-[var(--z-surface)] text-[var(--z-fg)] shadow-2xl">
        <div className="relative border-b border-[var(--z-line)] p-8">
          <button onClick={close} aria-label="Close" className={`absolute right-6 top-6 grid h-9 w-9 place-items-center rounded-lg hover:bg-[var(--z-soft)] ${focus}`}><X size={18} /></button>
          <h2 id="ps-title" className="text-2xl font-semibold tracking-tight">Project settings</h2>
          <p className={`mt-1 text-sm ${muted}`}>Update the brief, timeline and status.</p>
        </div>
        <div className="space-y-5 p-8">
          <label className="block text-sm font-medium">Project name
            <input autoFocus value={name} onChange={e => setName(e.target.value)} className={`${field} mt-2 font-normal`} />
          </label>
          <label className="block text-sm font-medium">Description
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4} className={`${field} mt-2 h-auto resize-none py-3 font-normal`} />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="text-sm font-medium">Status
              <div className="mt-2 font-normal"><Dropdown full up label="Status" value={status} onChange={setStatus} options={statusChoices} /></div>
            </div>
            <label className="block text-sm font-medium">Target date
              <input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} className={`${field} mt-2 font-normal`} />
            </label>
          </div>
          {error && <p role="alert" className="text-sm font-medium">{error}</p>}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[var(--z-line)] p-6">
          <button onClick={close} className={`h-11 rounded-xl px-5 text-sm font-medium hover:bg-[var(--z-soft)] ${focus}`}>Cancel</button>
          <button onClick={save} disabled={update.isPending} data-testid="button-save-project"
            className={`h-11 rounded-xl bg-[var(--z-inv)] px-6 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 disabled:opacity-50 ${focus}`}>
            {update.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProjectBoardView;