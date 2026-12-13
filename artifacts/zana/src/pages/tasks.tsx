import { useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import {
    useGetMe,
    useGetOverview,
    useListProjects,
    useUpdateTask,
    getGetProjectQueryOptions,
    getGetProjectQueryKey,
    getGetOverviewQueryKey,
    getListProjectsQueryKey,
} from '@workspace/api-client-react';
import type { Project, Task } from '@workspace/api-client-react';
import { CheckCircle2, Circle, Clock, Inbox, ListChecks, Plus, Search } from 'lucide-react';
import { AppShell, NewProjectModal, card, focus, muted, type Extra } from '@/components/app/AppShell';
import { LoadingState } from '@/components/app/LoadingState';
import { ErrorState } from '@/components/app/ErrorState';
import { TaskModal } from '@/components/app/modals/TaskModal';
import { ensureArray } from '@/lib/ensure-array';

type MyTask = Task & { dueDate?: string | null; projectId: string; projectName: string };

const isToday = (t: MyTask) => !!t.dueDate && new Date(t.dueDate).toDateString() === new Date().toDateString();
const isOverdue = (t: MyTask) => t.status !== 'done' && !!t.dueDate && new Date(t.dueDate) < new Date();

const tabs = {
    open: { label: 'Open', match: (t: MyTask) => t.status !== 'done' },
    today: { label: 'Due today', match: (t: MyTask) => t.status !== 'done' && isToday(t) },
    upcoming: { label: 'Upcoming', match: (t: MyTask) => t.status !== 'done' && !!t.dueDate && new Date(t.dueDate) > new Date() && !isToday(t) },
    overdue: { label: 'Overdue', match: isOverdue },
    completed: { label: 'Completed', match: (t: MyTask) => t.status === 'done' },
    all: { label: 'All', match: () => true },
};

export default function Tasks() {
    const me = useGetMe();
    const overview = useGetOverview();
    const projects = useListProjects();
    const update = useUpdateTask();
    const qc = useQueryClient();
    const [, setLocation] = useLocation();

    const [tab, setTab] = useState<keyof typeof tabs>('open');
    const [q, setQ] = useState('');
    const [modal, setModal] = useState<{ projectId: string; task?: Task } | null>(null);
    const [creating, setCreating] = useState(false);

    // There's no "my tasks" endpoint, so load each project's board and combine them.
    const list = ensureArray<Project>(projects.data);
    const boards = useQueries({ queries: list.map(p => getGetProjectQueryOptions(p.id)) });

    const mine: MyTask[] = boards.flatMap(b => {
        if (!b.data?.project) return [];
        const { project, tasks, members } = b.data;
        const myIds = [me.data?.id, ...ensureArray<(typeof members)[number]>(members).filter(m => m.email === me.data?.email).map(m => m.id)];
        return ensureArray<Task>(tasks)
            .filter(t => t.assigneeId && myIds.includes(t.assigneeId))
            .map(t => ({ ...t, projectId: project.id, projectName: project.name }));
    });

    const count = (k: keyof typeof tabs) => mine.filter(tabs[k].match).length;
    const shown = mine
        .filter(t => tabs[tab].match(t) && `${t.title} ${t.projectName}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => (a.dueDate ? +new Date(a.dueDate) : Infinity) - (b.dueDate ? +new Date(b.dueDate) : Infinity));

    const shellProps = {
        activeLabel: 'My tasks',
        eyebrow: 'Personal workspace',
        title: 'My tasks',
        subtitle: 'Focus on your assigned work, from today’s priorities to what’s next.',
        extra: { ...(overview.data ?? {}), userName: me.data?.name, userEmail: me.data?.email } as Extra,
    };

    if (me.isLoading || projects.isLoading || boards.some(b => b.isLoading)) {
        return <AppShell {...shellProps}><LoadingState /></AppShell>;
    }
    if (me.isError || projects.isError || boards.some(b => b.isError)) {
        return <AppShell {...shellProps}><ErrorState retry={() => { me.refetch(); projects.refetch(); boards.forEach(b => b.refetch()); }} /></AppShell>;
    }

    // A task needs a project, so with none we open "new project" first.
    const addTask = () => (list.length ? setModal({ projectId: list[0].id }) : setCreating(true));

    const toggle = (t: MyTask) =>
        update.mutate(
            { projectId: t.projectId, taskId: t.id, data: { status: t.status === 'done' ? 'not_done' : 'done' } },
            {
                onSuccess: () => {
                    qc.invalidateQueries({ queryKey: getGetProjectQueryKey(t.projectId) });
                    qc.invalidateQueries({ queryKey: getListProjectsQueryKey() });
                    qc.invalidateQueries({ queryKey: getGetOverviewQueryKey() });
                },
                onError: () => window.alert('Could not update that task. Please try again.'),
            },
        );

    const addButton = (
        <button onClick={addTask} className={`flex h-11 items-center gap-2 rounded-xl bg-[var(--z-inv)] px-5 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 ${focus}`}>
            <Plus size={16} /> Add task
        </button>
    );

    return (
        <AppShell {...shellProps} onCreate={() => setCreating(true)}>
            <div className="grid gap-4 sm:grid-cols-3">
                {([['Open tasks', count('open'), ListChecks], ['Due today', count('today'), Clock], ['Completed', count('completed'), CheckCircle2]] as const).map(([label, value, Icon]) => (
                    <div key={label} className={`${card} flex items-center gap-5 p-5`}>
                        <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--z-soft)]"><Icon size={18} /></span>
                        <div>
                            <div className="text-3xl font-semibold tabular-nums">{value}</div>
                            <div className={`text-xs ${muted}`}>{label}</div>
                        </div>
                    </div>
                ))}
            </div>

            <section className={card}>
                <div className="flex flex-wrap items-center gap-3 border-b border-[var(--z-line)] p-5">
                    <div role="tablist" className="flex flex-1 flex-wrap gap-1">
                        {(Object.keys(tabs) as (keyof typeof tabs)[]).map(k => (
                            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                                className={`flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium ${focus} ${tab === k ? 'bg-[var(--z-inv)] text-[var(--z-invfg)]' : `${muted} hover:bg-[var(--z-soft)]`}`}>
                                {tabs[k].label}
                                {k !== 'all' && k !== 'upcoming' && <span className="text-xs tabular-nums opacity-70">{count(k)}</span>}
                            </button>
                        ))}
                    </div>
                    <label className="relative min-w-[220px]">
                        <Search size={16} className={`absolute left-4 top-1/2 -translate-y-1/2 ${muted}`} />
                        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search tasks…"
                            className={`h-11 w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] pl-10 pr-4 text-sm text-[var(--z-fg)] placeholder:text-[var(--z-muted)] ${focus}`} />
                    </label>
                    {addButton}
                </div>

                {shown.length ? (
                    <ul>
                        {shown.map(t => (
                            <li key={t.id} className="flex items-center gap-4 border-b border-[var(--z-line)] px-6 py-4 last:border-0">
                                <button onClick={() => toggle(t)} disabled={update.isPending} className={`rounded-full ${focus}`}
                                    aria-label={t.status === 'done' ? `Reopen ${t.title}` : `Complete ${t.title}`}>
                                    {t.status === 'done' ? <CheckCircle2 size={20} /> : <Circle size={20} className={muted} />}
                                </button>
                                <button onClick={() => setModal({ projectId: t.projectId, task: t })} className={`min-w-0 flex-1 text-left ${focus}`}>
                                    <div className={`truncate text-sm font-semibold ${t.status === 'done' ? `line-through ${muted}` : ''}`}>{t.title}</div>
                                    <div className={`truncate text-xs ${muted}`}>{t.projectName}</div>
                                </button>
                                {t.dueDate && (
                                    <span className={`text-xs ${isOverdue(t) ? 'font-semibold' : muted}`}>
                                        {isOverdue(t) ? 'Overdue · ' : ''}{new Date(t.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="grid justify-items-center px-6 py-16 text-center">
                        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--z-soft)]"><Inbox size={20} /></span>
                        <h3 className="mt-5 font-semibold">No tasks in this view</h3>
                        <p className={`mb-6 mt-1 max-w-sm text-sm ${muted}`}>You’re all clear here. Add a task when something new comes up.</p>
                        {addButton}
                    </div>
                )}
            </section>

            {modal && (
                <TaskModal
                    projectId={modal.projectId}
                    task={modal.task}
                    defaultAssigneeEmail={me.data?.email}
                    members={[]}
                    close={() => setModal(null)}
                    after={() => setModal(null)}
                />
            )}
            {creating && <NewProjectModal close={() => setCreating(false)} onCreated={id => setLocation(`/project/${id}`)} />}
        </AppShell>
    );
}