// import { useMemo, useState, type ReactNode } from 'react';
// import { Link } from 'wouter';
// import { ArrowLeft, ArrowUpDown, Calendar, CheckCircle2, ChevronRight, CircleDashed, Clock, GripVertical, LayoutGrid, List, Plus, Search, Settings2, Trash2, Users } from 'lucide-react';
// import { DeleteProjectDialog, Dropdown, card, focus, initials, muted } from '@/components/app/AppShell';

// /* ---------- Data contract: map your API objects into these shapes (see adapter note) ---------- */
// export type BoardStatus = 'not_started' | 'in_progress' | 'completed';
// export type BoardTask = {
//   id: string | number; title: string; description?: string | null; status: BoardStatus;
//   priority?: 'low' | 'medium' | 'high' | 'urgent'; assignee?: { name: string } | null; dueDate?: string | null; createdAt?: string;
// };
// export type BoardProject = {
//   id: string | number; name: string; description?: string | null; status?: string;
//   dueDate?: string | null; createdAt?: string | null; members?: { name: string }[];
// };

// const columns: { key: BoardStatus; label: string; icon: ReactNode }[] = [
//   { key: 'not_started', label: 'Not started', icon: <CircleDashed size={18} /> },
//   { key: 'in_progress', label: 'In progress', icon: <Clock size={18} /> },
//   { key: 'completed', label: 'Completed', icon: <CheckCircle2 size={18} /> },
// ];
// const statusOptions = columns.map(c => ({ value: c.key, label: c.label }));
// const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
// const prio: Record<string, string> = {
//   urgent: 'bg-[var(--z-inv)] text-[var(--z-invfg)]',
//   high: 'border border-[var(--z-fg)] text-[var(--z-fg)]',
//   medium: 'bg-[var(--z-soft)] text-[var(--z-fg)]',
//   low: 'border border-dashed border-[var(--z-line2)] text-[var(--z-muted)]',
// };
// const fmt = (iso: string) => {
//   const d = new Date(iso);
//   const date = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
//   return d.getHours() || d.getMinutes() ? `${date}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : date;
// };
// const Avatar = ({ name }: { name: string }) => (
//   <span title={name} className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--z-line2)] bg-[var(--z-soft)] text-[10px] font-semibold text-[var(--z-fg)]">{initials(name)}</span>
// );
// const Pill = ({ p }: { p?: string }) => (p ? <span className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize ${prio[p]}`}>{p}</span> : null);

// export default function ProjectBoardView({ project, tasks, onAddTask, onStatusChange, onOpenTask, onSettings }: {
//   project: BoardProject; tasks: BoardTask[];
//   onAddTask: (status?: BoardStatus) => void;
//   onStatusChange: (task: BoardTask, status: BoardStatus) => void;
//   onOpenTask?: (task: BoardTask) => void;
//   onSettings?: () => void;
// }) {
//   const [view, setView] = useState<'board' | 'list'>('board');
//   const [q, setQ] = useState('');
//   const [who, setWho] = useState('all');
//   const [sort, setSort] = useState('manual');
//   const [dragId, setDragId] = useState<string | number | null>(null);
//   const [over, setOver] = useState<BoardStatus | null>(null);

//   const total = tasks.length;
//   const done = tasks.filter(t => t.status === 'completed').length;
//   const pct = total ? Math.round((done / total) * 100) : 0;
//   const members = project.members ?? [];

//   const shown = useMemo(() => {
//     const out = tasks.filter(t =>
//       `${t.title} ${t.description ?? ''}`.toLowerCase().includes(q.toLowerCase()) && (who === 'all' || t.assignee?.name === who));
//     if (sort === 'due') out.sort((a, b) => (a.dueDate ? +new Date(a.dueDate) : Infinity) - (b.dueDate ? +new Date(b.dueDate) : Infinity));
//     if (sort === 'priority') out.sort((a, b) => (rank[a.priority ?? 'low'] ?? 3) - (rank[b.priority ?? 'low'] ?? 3));
//     return out;
//   }, [tasks, q, who, sort]);

//   const due = (t: BoardTask) => {
//     if (!t.dueDate) return null;
//     const late = t.status !== 'completed' && new Date(t.dueDate) < new Date();
//     return <span className={`text-xs ${late ? 'font-semibold' : muted}`}>{late ? 'Overdue · ' : ''}{fmt(t.dueDate)}</span>;
//   };
//   const statusDd = (t: BoardTask) => (
//     <Dropdown full label={`Status of ${t.title}`} value={t.status} onChange={v => onStatusChange(t, v as BoardStatus)} options={statusOptions} />
//   );

//   return (
//     <div className="space-y-5">
//       <nav className={`flex items-center gap-2 text-sm ${muted}`} aria-label="Breadcrumb">
//         <ArrowLeft size={15} /><Link href="/projects" className={`hover:underline ${focus}`}>Projects</Link>
//         <ChevronRight size={14} /><span className="font-medium text-[var(--z-fg)]">{project.name}</span>
//       </nav>

//       {/* Header card */}
//       <section className={`${card} overflow-hidden`}>
//         <div className="p-6 lg:p-8">
//           <div className="flex flex-wrap items-start justify-between gap-4">
//             <div className="min-w-0">
//               <div className="flex flex-wrap items-center gap-3">
//                 <h2 className="text-3xl font-semibold tracking-tight">{project.name}</h2>
//                 <span className="rounded-full border border-[var(--z-fg)] px-3 py-1 text-xs font-medium capitalize">{project.status ?? 'Active'}</span>
//               </div>
//               {project.description && <p className={`mt-3 max-w-3xl text-sm ${muted}`}>{project.description}</p>}
//               <div className={`mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs ${muted}`}>
//                 {project.dueDate && <span className="flex items-center gap-2"><Calendar size={14} />Due {fmt(project.dueDate)}</span>}
//                 <span className="flex items-center gap-2"><Users size={14} />{members.length || 1} {members.length === 1 || !members.length ? 'collaborator' : 'collaborators'}</span>
//                 {project.createdAt && <span>Created {fmt(project.createdAt)}</span>}
//               </div>
//             </div>
//             <div className="flex items-center gap-3">
//               <div className="flex -space-x-2">
//                 {members.slice(0, 4).map(m => (
//                   <span key={m.name} className="rounded-full border-2 border-[var(--z-surface)]"><Avatar name={m.name} /></span>
//                 ))}
//               </div>

//               <button
//                 onClick={onSettings}
//                 disabled={!onSettings}
//                 className={`flex h-11 items-center gap-2 rounded-xl border border-[var(--z-line2)] px-4 text-sm font-medium hover:bg-[var(--z-soft)] disabled:cursor-not-allowed disabled:opacity-50 ${focus}`}
//               >
//                 <Settings2 size={16} />Settings
//               </button>

//               <button
//                 onClick={() => setConfirmDelete(true)}
//                 aria-label="Delete project"
//                 title="Delete project"
//                 data-testid="button-delete-project"
//                 className={`grid h-11 w-11 place-items-center rounded-xl border border-[var(--z-line2)] text-[var(--z-muted)] hover:border-[var(--z-fg)] hover:bg-[var(--z-soft)] hover:text-[var(--z-fg)] ${focus}`}
//               >
//                 <Trash2 size={16} />
//               </button>

//               <button onClick={() => onAddTask()} data-testid="button-new-task" className={`flex h-11 items-center gap-2 rounded-xl bg-[var(--z-inv)] px-5 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 ${focus}`}>
//                 <Plus size={16} />Add task
//               </button>
//             </div>
//           </div>
//         </div>
//         <dl className="grid grid-cols-2 divide-x divide-y divide-[var(--z-line)] border-t border-[var(--z-line)] lg:grid-cols-4 lg:divide-y-0">
//           {[['Overall progress', `${pct}%`], ['Open tasks', total - done], ['Completed', done], ['Total tasks', total]].map(([l, v]) => (
//             <div key={l} className="px-6 py-5 lg:px-8"><dd className="text-2xl font-semibold tabular-nums">{v}</dd><dt className={`mt-1 text-xs ${muted}`}>{l}</dt></div>
//           ))}
//         </dl>
//       </section>

//       {/* Toolbar */}
//       <div className="flex flex-wrap items-center gap-3">
//         <div role="tablist" className="flex rounded-xl border border-[var(--z-line)] bg-[var(--z-surface)] p-1">
//           {([['board', 'Board', <LayoutGrid size={15} key="b" />], ['list', 'List', <List size={15} key="l" />]] as const).map(([k, l, i]) => (
//             <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}
//               className={`flex h-10 items-center gap-2 rounded-lg px-4 text-sm ${focus} ${view === k ? 'bg-[var(--z-inv)] font-semibold text-[var(--z-invfg)]' : 'text-[var(--z-muted)] hover:text-[var(--z-fg)]'}`}>{i}{l}</button>
//           ))}
//         </div>
//         <label className="relative min-w-[220px] flex-1">
//           <Search size={16} className={`absolute left-4 top-1/2 -translate-y-1/2 ${muted}`} />
//           <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search this project…"
//             className={`h-12 w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] pl-10 pr-4 text-sm text-[var(--z-fg)] placeholder:text-[var(--z-muted)] ${focus}`} />
//         </label>
//         <Dropdown label="Filter by assignee" icon={<Users size={16} />} value={who} onChange={setWho}
//           options={[{ value: 'all', label: 'All assignees' }, ...members.map(m => ({ value: m.name, label: m.name }))]} />
//         <Dropdown label="Sort tasks" icon={<ArrowUpDown size={16} />} value={sort} onChange={setSort}
//           options={[{ value: 'manual', label: 'Manual order' }, { value: 'due', label: 'Due date' }, { value: 'priority', label: 'Priority' }]} />
//       </div>

//       {view === 'board' ? (
//         <div className="grid gap-5 lg:grid-cols-3">
//           {columns.map(c => {
//             const items = shown.filter(t => t.status === c.key);
//             return (
//               <section key={c.key} aria-label={c.label}
//                 onDragOver={e => { e.preventDefault(); setOver(c.key); }} onDragLeave={() => setOver(null)}
//                 onDrop={() => { const t = tasks.find(x => x.id === dragId); if (t && t.status !== c.key) onStatusChange(t, c.key); setDragId(null); setOver(null); }}
//                 className={`${card} flex min-h-[320px] flex-col p-4 transition ${over === c.key ? 'border-[var(--z-fg)]' : ''}`}>
//                 <header className="flex items-center gap-3 px-2 py-2">
//                   {c.icon}<h3 className="font-semibold">{c.label}</h3>
//                   <span className="rounded-full bg-[var(--z-soft)] px-2 py-0.5 text-xs tabular-nums">{items.length}</span>
//                   <button onClick={() => onAddTask(c.key)} aria-label={`Add task to ${c.label}`} className={`ml-auto grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--z-soft)] ${focus}`}><Plus size={16} /></button>
//                 </header>
//                 <div className="mt-2 flex-1 space-y-3">
//                   {items.map(t => (
//                     <article key={t.id} draggable onDragStart={() => setDragId(t.id)} onDragEnd={() => { setDragId(null); setOver(null); }}
//                       className={`rounded-xl border border-[var(--z-line)] bg-[var(--z-surface)] p-4 ${dragId === t.id ? 'opacity-40' : ''}`}>
//                       <div className="flex items-start gap-2">
//                         <GripVertical size={15} className={`mt-0.5 shrink-0 cursor-grab ${muted}`} aria-hidden />
//                         <button onClick={() => onOpenTask?.(t)} className={`min-w-0 flex-1 text-left text-sm font-semibold ${focus}`}>{t.title}</button>
//                         <Pill p={t.priority} />
//                       </div>
//                       {t.description && <p className={`mt-2 line-clamp-2 text-xs ${muted}`}>{t.description}</p>}
//                       <div className="mt-4 flex items-center justify-between gap-3">
//                         {t.assignee ? <Avatar name={t.assignee.name} /> : <span />}{due(t)}
//                       </div>
//                       <div className="mt-3 border-t border-[var(--z-line)] pt-3">{statusDd(t)}</div>
//                     </article>
//                   ))}
//                   <button onClick={() => onAddTask(c.key)} className={`flex h-11 w-full items-center gap-2 rounded-xl border border-dashed border-[var(--z-line2)] px-4 text-sm ${muted} hover:border-[var(--z-fg)] hover:text-[var(--z-fg)] ${focus}`}><Plus size={15} />Add task</button>
//                 </div>
//               </section>
//             );
//           })}
//         </div>
//       ) : (
//         <div className={`${card} overflow-x-auto`}>
//           <div className="min-w-[860px]">
//             <div className={`grid grid-cols-[2.2fr_1.2fr_.8fr_1fr_1fr] gap-4 border-b border-[var(--z-line)] px-6 py-4 text-[11px] font-medium uppercase tracking-wider ${muted}`}>
//               <span>Task</span><span>Status</span><span>Priority</span><span>Assignee</span><span>Due date</span>
//             </div>
//             {shown.map(t => (
//               <div key={t.id} className="grid grid-cols-[2.2fr_1.2fr_.8fr_1fr_1fr] items-center gap-4 border-b border-[var(--z-line)] px-6 py-4 last:border-0">
//                 <button onClick={() => onOpenTask?.(t)} className={`min-w-0 text-left ${focus}`}>
//                   <div className="truncate text-sm font-semibold">{t.title}</div>
//                   {t.description && <div className={`truncate text-xs ${muted}`}>{t.description}</div>}
//                 </button>
//                 <div>{statusDd(t)}</div>
//                 <div><Pill p={t.priority} /></div>
//                 <div className="flex items-center gap-2 text-sm">{t.assignee && <><Avatar name={t.assignee.name} />{t.assignee.name}</>}</div>
//                 <div>{due(t)}</div>
//               </div>
//             ))}
//           </div>
//         </div>
//       )}

//       {!shown.length && (
//         <div className="grid place-items-center rounded-2xl border border-dashed border-[var(--z-line2)] px-6 py-14 text-center">
//           <h3 className="font-semibold">{tasks.length ? 'No tasks match your filters' : 'No tasks yet'}</h3>
//           <p className={`mt-1 text-sm ${muted}`}>{tasks.length ? 'Try a different search or assignee.' : 'Add the first task to get this project moving.'}</p>
//         </div>
//       )}
//     </div>
//   );
// }




import { useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpDown, Calendar, CheckCircle2, ChevronRight, CircleDashed, Clock, GripVertical, LayoutGrid, List, Plus, Search, Trash2, Users } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { Dropdown, card, focus, initials, muted } from '@/components/app/AppShell';
import { DeleteProjectDialog } from '@/components/app/DeleteProjectDialog';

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

export default function ProjectBoardView({ project, tasks, onAddTask, onStatusChange, onOpenTask }: {
  project: BoardProject; tasks: BoardTask[];
  onAddTask: (status?: BoardStatus) => void;
  onStatusChange: (task: BoardTask, status: BoardStatus) => void;
  onOpenTask?: (task: BoardTask) => void;
}) {
  const [, setLocation] = useLocation();
  const [confirmDelete, setConfirmDelete] = useState(false);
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
        <div className="p-6 lg:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 basis-80">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-3xl font-semibold tracking-tight">{project.name}</h2>
                <span className="rounded-full border border-[var(--z-fg)] px-3 py-1 text-xs font-medium capitalize">{project.status ?? 'Active'}</span>
              </div>
              {project.description && <p className={`mt-3 max-w-3xl text-sm ${muted}`}>{project.description}</p>}
              <div className={`mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs ${muted}`}>
                {project.dueDate && <span className="flex items-center gap-2"><Calendar size={14} />Due {fmt(project.dueDate)}</span>}
                <span className="flex items-center gap-2"><Users size={14} />{members.length || 1} {members.length === 1 || !members.length ? 'collaborator' : 'collaborators'}</span>
                {project.createdAt && <span>Created {fmt(project.createdAt)}</span>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <div className="flex -space-x-2">
                {members.slice(0, 4).map(m => (
                  <span key={m.name} className="rounded-full border-2 border-[var(--z-surface)]"><Avatar name={m.name} /></span>
                ))}
              </div>

              <button
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete project"
                title="Delete project"
                data-testid="button-delete-project"
                className={`grid h-11 w-11 place-items-center rounded-xl border border-[var(--z-line2)] text-[var(--z-muted)] hover:border-[var(--z-fg)] hover:bg-[var(--z-soft)] hover:text-[var(--z-fg)] ${focus}`}
              >
                <Trash2 size={16} />
              </button>

              <button onClick={() => onAddTask()} data-testid="button-new-task" className={`flex h-11 items-center gap-2 rounded-xl bg-[var(--z-inv)] px-5 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 ${focus}`}>
                <Plus size={16} />Add task
              </button>
            </div>
          </div>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-y divide-[var(--z-line)] border-t border-[var(--z-line)] lg:grid-cols-4 lg:divide-y-0">
          {[['Overall progress', `${pct}%`], ['Open tasks', total - done], ['Completed', done], ['Total tasks', total]].map(([l, v]) => (
            <div key={l} className="px-6 py-5 lg:px-8"><dd className="text-2xl font-semibold tabular-nums">{v}</dd><dt className={`mt-1 text-xs ${muted}`}>{l}</dt></div>
          ))}
        </dl>
      </section>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" className="flex rounded-xl border border-[var(--z-line)] bg-[var(--z-surface)] p-1">
          {([['board', 'Board', <LayoutGrid size={15} key="b" />], ['list', 'List', <List size={15} key="l" />]] as const).map(([k, l, i]) => (
            <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}
              className={`flex h-10 items-center gap-2 rounded-lg px-4 text-sm ${focus} ${view === k ? 'bg-[var(--z-inv)] font-semibold text-[var(--z-invfg)]' : 'text-[var(--z-muted)] hover:text-[var(--z-fg)]'}`}>{i}{l}</button>
          ))}
        </div>
        <label className="relative min-w-[220px] flex-1">
          <Search size={16} className={`absolute left-4 top-1/2 -translate-y-1/2 ${muted}`} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search this project…"
            className={`h-12 w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] pl-10 pr-4 text-sm text-[var(--z-fg)] placeholder:text-[var(--z-muted)] ${focus}`} />
        </label>
        <Dropdown label="Filter by assignee" icon={<Users size={16} />} value={who} onChange={setWho}
          options={[{ value: 'all', label: 'All assignees' }, ...members.map(m => ({ value: m.name, label: m.name }))]} />
        <Dropdown label="Sort tasks" icon={<ArrowUpDown size={16} />} value={sort} onChange={setSort}
          options={[{ value: 'manual', label: 'Manual order' }, { value: 'due', label: 'Due date' }, { value: 'priority', label: 'Priority' }]} />
      </div>

      {view === 'board' ? (
        <div className="grid gap-5 lg:grid-cols-3">
          {columns.map(c => {
            const items = shown.filter(t => t.status === c.key);
            return (
              <section key={c.key} aria-label={c.label}
                onDragOver={e => { e.preventDefault(); setOver(c.key); }} onDragLeave={() => setOver(null)}
                onDrop={() => { const t = tasks.find(x => x.id === dragId); if (t && t.status !== c.key) onStatusChange(t, c.key); setDragId(null); setOver(null); }}
                className={`${card} flex min-h-[320px] flex-col p-4 transition ${over === c.key ? 'border-[var(--z-fg)]' : ''}`}>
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
      {confirmDelete && <DeleteProjectDialog project={project} taskCount={tasks.length} close={() => setConfirmDelete(false)} onDeleted={() => setLocation('/projects')} />}
    </div>
  );
}