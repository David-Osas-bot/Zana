import { useState } from 'react';
import { useLocation } from 'wouter';
import { useGetMe, useGetOverview, useListProjects } from '@workspace/api-client-react';
import type { Activity, Project } from '@workspace/api-client-react';
import { Activity as ActivityIcon, CheckCheck, FolderKanban, ListChecks, UserPlus } from 'lucide-react';
import { AppShell, NewProjectModal, card, focus, muted, type Extra } from '@/components/app/AppShell';
import { LoadingState } from '@/components/app/LoadingState';
import { ErrorState } from '@/components/app/ErrorState';
import { ensureArray } from '@/lib/ensure-array';
import { formatTimeAgo } from '@/lib/utils';

const filters = [
    { key: 'all', label: 'All' },
    { key: 'project', label: 'Projects' },
    { key: 'task', label: 'Tasks' },
    { key: 'member', label: 'Team' },
] as const;
const icons = { project: FolderKanban, task: ListChecks, member: UserPlus };

// Only treat ISO timestamps as dates. Text such as "2 hours ago" is shown as it is.
const toDate = (time: string) => (/^\d{4}-\d{2}-\d{2}/.test(time) ? new Date(time) : null);

// The API has no read/unread flag, so it's remembered in this browser only.
const READ_KEY = 'zana-read-activity';
const loadRead = (): string[] => {
    try { return ensureArray<string>(JSON.parse(localStorage.getItem(READ_KEY) ?? '[]')); } catch { return []; }
};

export default function ActivityPage() {
    const me = useGetMe();
    const overview = useGetOverview();
    const projects = useListProjects();
    const [, setLocation] = useLocation();
    const [filter, setFilter] = useState<(typeof filters)[number]['key']>('all');
    const [read, setRead] = useState<string[]>(loadRead);
    const [creating, setCreating] = useState(false);

    const shellProps = {
        activeLabel: 'Activity',
        eyebrow: 'Workspace history',
        title: 'Activity',
        subtitle: 'The latest project and team updates.',
        extra: { ...(overview.data ?? {}), userName: me.data?.name, userEmail: me.data?.email } as Extra,
    };

    if (overview.isLoading) return <AppShell {...shellProps}><LoadingState /></AppShell>;
    if (overview.isError) return <AppShell {...shellProps}><ErrorState retry={() => overview.refetch()} /></AppShell>;

    const all = ensureArray<Activity>(overview.data?.activities);
    const unread = all.filter(a => !read.includes(a.id));
    const list = ensureArray<Project>(projects.data);

    const shown = all
        .filter(a => filter === 'all' || a.kind === filter)
        .sort((a, b) => (toDate(b.time)?.getTime() ?? 0) - (toDate(a.time)?.getTime() ?? 0));

    const days = new Map<string, Activity[]>();
    shown.forEach(a => {
        const day = toDate(a.time)?.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) ?? 'Recent';
        days.set(day, [...(days.get(day) ?? []), a]);
    });

    const markAllRead = () => {
        const ids = all.map(a => a.id);
        setRead(ids);
        try { localStorage.setItem(READ_KEY, JSON.stringify(ids)); } catch { /* storage unavailable */ }
    };

    return (
        <AppShell {...shellProps} onCreate={() => setCreating(true)}>
            <div className="mx-auto max-w-5xl space-y-5">
                <div className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
                    <div role="tablist" className="flex flex-wrap gap-1">
                        {filters.map(f => (
                            <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)}
                                className={`h-10 rounded-xl px-4 text-sm font-medium ${focus} ${filter === f.key ? 'bg-[var(--z-inv)] text-[var(--z-invfg)]' : `${muted} hover:bg-[var(--z-soft)]`}`}>
                                {f.label}
                            </button>
                        ))}
                    </div>
                    <button onClick={markAllRead} disabled={!unread.length}
                        className={`flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium hover:bg-[var(--z-soft)] disabled:opacity-40 ${focus}`}>
                        <CheckCheck size={16} /> Mark all as read{unread.length ? ` (${unread.length})` : ''}
                    </button>
                </div>

                {[...days].map(([day, items]) => (
                    <section key={day} className={card}>
                        <header className="flex items-center justify-between border-b border-[var(--z-line)] px-6 py-4">
                            <h2 className="flex items-center gap-3 text-sm font-semibold"><ActivityIcon size={16} />{day}</h2>
                            <span className={`text-xs ${muted}`}>{items.length} {items.length === 1 ? 'update' : 'updates'}</span>
                        </header>
                        <ul className="px-6">
                            {items.map(a => {
                                const Icon = icons[a.kind] ?? ActivityIcon;
                                const project = list.find(p => a.text.includes(p.name));
                                const date = toDate(a.time);
                                return (
                                    <li key={a.id} className="flex items-start gap-4 border-b border-[var(--z-line)] py-5 last:border-0">
                                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--z-soft)]"><Icon size={16} /></span>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm">{a.text}</p>
                                            {project && (
                                                <button onClick={() => setLocation(`/project/${project.id}`)}
                                                    className={`mt-2 flex items-center gap-2 rounded-lg bg-[var(--z-soft)] px-3 py-1.5 text-xs ${muted} ${focus}`}>
                                                    <FolderKanban size={13} />{project.name}
                                                </button>
                                            )}
                                            <p className={`mt-2 text-xs ${muted}`}>
                                                {date ? `${formatTimeAgo(a.time)} · ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : a.time}
                                            </p>
                                        </div>
                                        {!read.includes(a.id) && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--z-fg)]" role="img" aria-label="Unread" />}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                ))}

                {!shown.length && (
                    <div className="rounded-2xl border border-dashed border-[var(--z-line2)] px-6 py-16 text-center">
                        <h3 className="font-semibold">No activity here yet</h3>
                        <p className={`mt-1 text-sm ${muted}`}>Updates appear as your team works on projects and tasks.</p>
                    </div>
                )}
            </div>

            {creating && <NewProjectModal close={() => setCreating(false)} onCreated={id => setLocation(`/project/${id}`)} />}
        </AppShell>
    );
}