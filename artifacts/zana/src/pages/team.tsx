import { useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import {
    useCreateInvite,
    useGetMe,
    useGetOverview,
    useListProjects,
    getGetProjectQueryOptions,
    getListProjectMembersQueryOptions,
    getGetProjectQueryKey,
    getListProjectMembersQueryKey,
    getGetOverviewQueryKey,
} from '@workspace/api-client-react';
import type { Member, Project, Task } from '@workspace/api-client-react';
import { FolderKanban, ListChecks, Plus, ShieldCheck, UserPlus, X } from 'lucide-react';
import { AppShell, Dropdown, NewProjectModal, card, focus, initials, muted, type Extra } from '@/components/app/AppShell';
import { LoadingState } from '@/components/app/LoadingState';
import { ErrorState } from '@/components/app/ErrorState';
import { ensureArray } from '@/lib/ensure-array';

type Person = { email: string; name: string; active: boolean; owner: boolean; projects: number; openTasks: number };

const primary = `flex h-11 items-center gap-2 rounded-xl bg-[var(--z-inv)] px-5 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 disabled:opacity-50 ${focus}`;

export default function Team() {
    const me = useGetMe();
    const overview = useGetOverview();
    const projects = useListProjects();
    const [, setLocation] = useLocation();
    const [inviting, setInviting] = useState(false);
    const [creating, setCreating] = useState(false);

    // Members belong to projects, so load each project's members and merge them by email.
    const list = ensureArray<Project>(projects.data);
    const boards = useQueries({ queries: list.map(p => getGetProjectQueryOptions(p.id)) });
    const memberQueries = useQueries({ queries: list.map(p => getListProjectMembersQueryOptions(p.id)) });

    const byEmail = new Map<string, Person>();
    memberQueries.forEach((query, i) => {
        const tasks = ensureArray<Task>(boards[i]?.data?.tasks);
        ensureArray<Member>(query.data).forEach(m => {
            const key = m.email.toLowerCase();
            const person = byEmail.get(key) ?? { email: m.email, name: m.name || m.email, active: false, owner: false, projects: 0, openTasks: 0 };
            person.active ||= m.status === 'active';
            person.owner ||= m.role === 'owner';
            person.projects += 1;
            person.openTasks += tasks.filter(t => t.assigneeId === m.id && t.status !== 'done').length;
            byEmail.set(key, person);
        });
    });

    const isMe = (p: Person) => p.email.toLowerCase() === me.data?.email.toLowerCase();
    const people = [...byEmail.values()].sort((a, b) => Number(isMe(b)) - Number(isMe(a)) || a.name.localeCompare(b.name));
    const active = people.filter(p => p.active).length;

    const shellProps = {
        activeLabel: 'Team members',
        eyebrow: 'Organization',
        title: 'Team members',
        subtitle: 'Manage the people collaborating across your workspace.',
        extra: { ...(overview.data ?? {}), userName: me.data?.name, userEmail: me.data?.email } as Extra,
    };

    const queries = [...boards, ...memberQueries];
    if (me.isLoading || projects.isLoading || queries.some(x => x.isLoading)) {
        return <AppShell {...shellProps}><LoadingState /></AppShell>;
    }
    if (me.isError || projects.isError || queries.some(x => x.isError)) {
        return <AppShell {...shellProps}><ErrorState retry={() => { me.refetch(); projects.refetch(); queries.forEach(x => x.refetch()); }} /></AppShell>;
    }

    return (
        <AppShell {...shellProps} onCreate={() => setCreating(true)}>
            <section className={`${card} p-6 lg:p-8`}>
                <div className="flex flex-wrap items-center justify-between gap-5">
                    <div>
                        <div className={`text-xs font-semibold uppercase tracking-wider ${muted}`}>Your team</div>
                        <h2 className="mt-3 text-2xl font-semibold tracking-tight">Small team. Shared momentum.</h2>
                        <p className={`mt-2 max-w-2xl text-sm ${muted}`}>Roles make ownership clear. Project and task counts update as your team works.</p>
                    </div>
                    {/* Invites are per project, so with none we create a project first. */}
                    <button onClick={() => (list.length ? setInviting(true) : setCreating(true))} className={primary}>
                        <Plus size={16} /> Invite collaborator
                    </button>
                </div>
                <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-[var(--z-line)] pt-6">
                    {([['Total members', people.length], ['Active', active], ['Pending invites', people.length - active]] as const).map(([label, value]) => (
                        <div key={label}>
                            <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
                            <dt className={`mt-1 text-xs ${muted}`}>{label}</dt>
                        </div>
                    ))}
                </dl>
            </section>

            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {people.map(p => (
                    <article key={p.email} className={`${card} p-6`}>
                        <div className="flex items-start gap-4">
                            <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--z-soft)] text-xs font-semibold">{initials(p.name)}</span>
                            <span className={`rounded-full border px-3 py-1 text-[11px] font-medium ${p.active ? 'border-[var(--z-fg)]' : `border-dashed border-[var(--z-line2)] ${muted}`}`}>
                                {p.active ? 'Active' : 'Invited'}
                            </span>
                        </div>
                        <h3 className="mt-5 truncate font-semibold">
                            {p.name}{isMe(p) && <span className={`ml-2 text-xs font-normal ${muted}`}>You</span>}
                        </h3>
                        <p className={`mt-1 truncate text-xs ${muted}`}>{p.email}</p>
                        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--z-line)] pt-5 text-xs">
                            <span className="flex items-center gap-2"><FolderKanban size={15} /><b>{p.projects}</b>{p.projects === 1 ? 'project' : 'projects'}</span>
                            <span className="flex items-center gap-2"><ListChecks size={15} /><b>{p.openTasks}</b>open {p.openTasks === 1 ? 'task' : 'tasks'}</span>
                        </div>
                        {p.owner && (
                            <div className={`mt-5 flex items-center gap-2 rounded-xl bg-[var(--z-soft)] px-4 py-3 text-xs ${muted}`}>
                                <ShieldCheck size={14} /> Project owner
                            </div>
                        )}
                    </article>
                ))}
            </div>

            {inviting && <InviteModal projects={list} close={() => setInviting(false)} />}
            {creating && <NewProjectModal close={() => setCreating(false)} onCreated={id => setLocation(`/project/${id}`)} />}
        </AppShell>
    );
}

function InviteModal({ projects, close }: { projects: Project[]; close: () => void }) {
    const qc = useQueryClient();
    const invite = useCreateInvite();
    const [email, setEmail] = useState('');
    const [projectId, setProjectId] = useState(projects[0].id);
    const [error, setError] = useState('');

    const submit = () => {
        if (invite.isPending) return;
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
        setError('');
        invite.mutate(
            { projectId, data: { email: email.trim() } },
            {
                onSuccess: () => {
                    qc.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
                    qc.invalidateQueries({ queryKey: getListProjectMembersQueryKey(projectId) });
                    qc.invalidateQueries({ queryKey: getGetOverviewQueryKey() });
                    close();
                },
                onError: () => setError('Could not send this invite. Please try again.'),
            },
        );
    };

    return (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/70 p-4"
            onMouseDown={e => e.target === e.currentTarget && close()} onKeyDown={e => e.key === 'Escape' && close()}>
            <div role="dialog" aria-modal="true" aria-labelledby="invite-title"
                className="w-full max-w-[560px] rounded-2xl border border-[var(--z-line)] bg-[var(--z-surface)] text-[var(--z-fg)] shadow-2xl">
                <div className="relative border-b border-[var(--z-line)] p-7">
                    <button onClick={close} aria-label="Close" className={`absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-lg hover:bg-[var(--z-soft)] ${focus}`}><X size={18} /></button>
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--z-soft)]"><UserPlus size={20} /></span>
                    <h2 id="invite-title" className="mt-5 text-2xl font-semibold tracking-tight">Invite a collaborator</h2>
                    <p className={`mt-1 text-sm ${muted}`}>Add a teammate to one of your projects.</p>
                </div>

                <div className="space-y-5 p-7">
                    <label className="block text-sm font-semibold">Work email
                        <input autoFocus type="email" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()}
                            placeholder="elena@company.com"
                            className="mt-2 h-12 w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] px-4 text-sm font-normal text-[var(--z-fg)] placeholder:text-[var(--z-muted)] outline-none focus:border-[var(--z-fg)] focus:ring-1 focus:ring-[var(--z-fg)]" />
                    </label>
                    <div className="text-sm font-semibold">
                        <div className="mb-2">Project</div>
                        <div className="font-normal">
                            <Dropdown full label="Project" value={projectId} onChange={setProjectId}
                                options={projects.map(p => ({ value: p.id, label: p.name }))} />
                        </div>
                    </div>
                    {error && <p role="alert" className="text-sm font-medium text-red-500">{error}</p>}
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-[var(--z-line)] p-6">
                    <button onClick={close} className={`h-11 rounded-xl px-5 text-sm font-medium hover:bg-[var(--z-soft)] ${focus}`}>Cancel</button>
                    <button onClick={submit} disabled={!email.trim() || invite.isPending} className={primary}>
                        {invite.isPending ? 'Inviting…' : 'Send invite'}
                    </button>
                </div>
            </div>
        </div>
    );
}