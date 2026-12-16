import { useMemo, useState } from 'react';
import { useGetOverview, useListProjects } from '@workspace/api-client-react';
import { ArrowRight, Calendar, FolderKanban, Plus, Search, SlidersHorizontal, ArrowUpDown } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { formatTimeAgo } from '@/lib/utils';
import { ensureArray } from '@/lib/ensure-array';
import { LoadingState } from '@/components/app/LoadingState';
import { ErrorState } from '@/components/app/ErrorState';
import { AppShell, DeleteIconButton, DeleteProjectDialog, Dropdown, NewProjectModal, statusOf, card, focus, initials, muted, type Extra, type ProjectX } from '@/components/app/AppShell';

type P = ProjectX & { targetDate?: string };
const sorts = { recent: 'Recently updated', due: 'Due date', progress: 'Progress', name: 'Name' } as const;
const statusLabels: Record<string, string> = { all: 'All statuses', active: 'Active', planning: 'Planning', 'on hold': 'On hold', completed: 'Completed' };
const pctOf = (p: P) => (p.taskCount ? Math.round(((p.completedTaskCount ?? 0) / p.taskCount) * 100) : 0);
const ctl = `h-12 rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] px-4 text-sm text-[var(--z-fg)] placeholder:text-[var(--z-muted)] ${focus}`;

export default function Projects() {
    const projects = useListProjects();
    const overview = useGetOverview();
    const [, setLocation] = useLocation();
    const [q, setQ] = useState('');
    const [status, setStatus] = useState('all');
    const [sort, setSort] = useState<keyof typeof sorts>('recent');
    const [creating, setCreating] = useState(false);
    const [toDelete, setToDelete] = useState<P | null>(null);

    const list = useMemo(() => ensureArray<P>(projects.data as P[]), [projects.data]);
    const shown = useMemo(() => {
        const out = list.filter(p =>
            `${p.name} ${p.description ?? ''}`.toLowerCase().includes(q.toLowerCase()) &&
            (status === 'all' || statusOf(p) === status));
        const due = (x: P) => (x.targetDate ? new Date(x.targetDate).getTime() : Infinity);
        return out.sort((a, b) =>
            sort === 'name' ? a.name.localeCompare(b.name)
                : sort === 'due' ? due(a) - due(b)
                    : sort === 'progress' ? pctOf(b) - pctOf(a)
                        : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }, [list, q, status, sort]);
    const counts = useMemo(() => Object.fromEntries(Object.keys(statusLabels).map(k => [k, k === 'all' ? list.length : list.filter(x => statusOf(x) === k).length])), [list]);

    const shellProps = { activeLabel: 'Projects', eyebrow: 'Workspace portfolio', title: 'Projects', subtitle: 'A clear view of every initiative, its health, and its momentum.', extra: (overview.data ?? {}) as Extra };
    if (projects.isLoading) return <AppShell {...shellProps}><LoadingState /></AppShell>;
    if (projects.isError) return <AppShell {...shellProps}><ErrorState retry={() => projects.refetch()} /></AppShell>;

    return (
        <AppShell {...shellProps} onCreate={() => setCreating(true)}>
            <div className={`${card} grid grid-cols-2 gap-3 p-4 sm:flex sm:flex-wrap sm:items-center sm:p-5`}>
                <label className="relative col-span-2 min-w-[220px] sm:col-span-1 sm:flex-1">
                    <Search size={16} className={`absolute left-4 top-1/2 -translate-y-1/2 ${muted}`} />
                    <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search projects…" className={`${ctl} w-full pl-10`} data-testid="input-search-projects" />
                </label>
                <div className="min-w-0"><Dropdown full label="Filter by status" icon={<SlidersHorizontal size={16} />} value={status} onChange={setStatus}
                    options={Object.entries(statusLabels).map(([value, label]) => ({ value, label, hint: counts[value] }))} /></div>
                <div className="min-w-0"><Dropdown full end label="Sort projects" icon={<ArrowUpDown size={16} />} value={sort} onChange={v => setSort(v as keyof typeof sorts)}
                    options={Object.entries(sorts).map(([value, label]) => ({ value, label }))} /></div>
                <button onClick={() => setCreating(true)} className={`hidden h-12 items-center gap-2 rounded-xl bg-[var(--z-inv)] px-5 sm:flex text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 ${focus}`}>
                    <Plus size={16} /> New project
                </button>
            </div>

            <div className="flex items-center justify-between px-1 text-sm">
                <span><b>{shown.length}</b> {shown.length === 1 ? 'project' : 'projects'}</span>
                <span className={`text-xs ${muted}`}>Ordered by {sorts[sort].toLowerCase()}</span>
            </div>

            {shown.length ? (
                <div className="grid gap-5 lg:grid-cols-2">
                    {shown.map(p => {
                        const done = p.completedTaskCount ?? 0;
                        const pct = p.taskCount ? Math.round((done / p.taskCount) * 100) : 0;
                        const members = p.members ?? [];
                        return (
                            <article key={p.id} data-testid={`card-project-${p.id}`} className={`${card} flex flex-col p-5 sm:p-6`}>
                                <div className="flex items-start justify-between">
                                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--z-inv)] text-[var(--z-invfg)]"><FolderKanban size={20} /></span>
                                    <div className="flex items-center gap-2"><span className="rounded-full border border-[var(--z-fg)] px-3 py-1 text-xs font-medium capitalize">{statusOf(p)}</span><DeleteIconButton onClick={() => setToDelete(p)} label={`Delete ${p.name}`} /></div>
                                </div>
                                <h3 className="mt-5 text-xl font-semibold tracking-tight">{p.name}</h3>
                                <p className={`mt-2 line-clamp-2 min-h-[2.75rem] text-sm ${muted}`}>{p.description || 'A focused space for the work ahead.'}</p>

                                <div className="mt-5 flex justify-between text-sm"><span className={muted}>Progress</span><b>{pct}%</b></div>
                                <div className="mt-2 h-2 rounded-full bg-[var(--z-line)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                                    <div className="h-full rounded-full bg-[var(--z-fg)]" style={{ width: `${pct}%` }} />
                                </div>
                                <div className={`mt-2 flex justify-between text-xs ${muted}`}>
                                    <span>{done} of {p.taskCount} tasks complete</span><span>{Math.max(0, p.taskCount - done)} open</span>
                                </div>

                                <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-[var(--z-soft)] p-4 text-sm">
                                    <div><div className={`text-xs ${muted}`}>Target date</div>
                                        <div className="mt-1 flex items-center gap-2 font-semibold"><Calendar size={14} />{p.targetDate ? new Date(p.targetDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Not set'}</div></div>
                                    <div><div className={`text-xs ${muted}`}>Last update</div>
                                        <div className="mt-1 font-semibold">{formatTimeAgo(p.updatedAt)}</div></div>
                                </div>

                                <div className="mt-5 flex items-center justify-between">
                                    <div className="flex -space-x-2">
                                        {members.slice(0, 4).map(m => (
                                            <span key={m} title={m} className="grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--z-surface)] bg-[var(--z-inv)] text-[10px] font-semibold text-[var(--z-invfg)]">{initials(m)}</span>
                                        ))}
                                        {members.length > 4 && <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--z-surface)] bg-[var(--z-soft)] text-[10px] font-semibold">+{members.length - 4}</span>}
                                    </div>
                                    <Link href={`/project/${p.id}`} className={`flex items-center gap-2 text-sm font-semibold ${focus}`}>Open project <ArrowRight size={15} /></Link>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <div className="grid place-items-center rounded-2xl border border-dashed border-[var(--z-line2)] px-6 py-16 text-center">
                    <h3 className="font-semibold">{q || status !== 'all' ? 'No projects match your filters' : 'A clear desk is a good start'}</h3>
                    <p className={`mt-1 max-w-sm text-sm ${muted}`}>{q || status !== 'all' ? 'Try a different search or status.' : 'Create your first project and give the next idea somewhere to land.'}</p>
                </div>
            )}

            {toDelete && <DeleteProjectDialog project={toDelete} taskCount={toDelete.taskCount} close={() => setToDelete(null)} />}
            {creating && <NewProjectModal close={() => setCreating(false)} onCreated={id => setLocation(`/project/${id}`)} />}
        </AppShell>
    );
}