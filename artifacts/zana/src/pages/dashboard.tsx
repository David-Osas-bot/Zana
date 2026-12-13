import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useGetOverview, useListProjects } from '@workspace/api-client-react';
import { ArrowRight, ArrowUpRight, Bell, CheckSquare, FolderKanban, Plus, UserPlus, Users, Activity as ActivityIcon } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { formatTimeAgo } from '@/lib/utils';
import { ensureArray } from '@/lib/ensure-array';
import type { Modal } from '@/lib/board';
import { LoadingState } from '@/components/app/LoadingState';
import { ErrorState } from '@/components/app/ErrorState';
import { AppShell, NewProjectModal, statusOf, card, muted, focus, initials, type ProjectX, type Extra } from '@/components/app/AppShell';

function Panel({ title, sub, action, children, className = '' }: { title: string; sub?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${card} p-6 ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {sub && <p className={`mt-1 text-sm ${muted}`}>{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function WeeklyChart({ data }: { data: NonNullable<Extra['weekly']> }) {
  const W = 640, H = 220, pad = 28;
  const max = Math.max(4, ...data.flatMap(d => [d.created, d.completed]));
  const x = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, data.length - 1);
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  const line = (k: 'created' | 'completed') => data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d[k])}`).join(' ');
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Tasks created and completed per day this week">
        {[0, 1, 2, 3, 4].map(i => (
          <line key={i} x1={pad} x2={W - pad} y1={y((max / 4) * i)} y2={y((max / 4) * i)} stroke="var(--z-line)" strokeDasharray="3 5" />
        ))}
        <path d={`${line('completed')} L${x(data.length - 1)},${H - pad} L${x(0)},${H - pad} Z`} fill="var(--z-fg)" opacity="0.06" />
        <path d={line('created')} fill="none" stroke="var(--z-muted)" strokeWidth="2" strokeDasharray="5 5" />
        <path d={line('completed')} fill="none" stroke="var(--z-fg)" strokeWidth="3" strokeLinecap="round" />
        {data.map((d, i) => <text key={d.day} x={x(i)} y={H - 6} textAnchor="middle" fontSize="12" fill="var(--z-muted)">{d.day}</text>)}
      </svg>
      <div className="mt-2 flex justify-center gap-6 text-sm text-[var(--z-fg)]">
        <span className="flex items-center gap-2"><i className="h-[3px] w-6 bg-[var(--z-inv)]" /> Completed</span>
        <span className="flex items-center gap-2"><i className="h-0 w-6 border-t-2 border-dashed border-neutral-500" /> Created</span>
      </div>
    </div>
  );
}

function Donut({ parts, total }: { parts: { label: string; value: number; fill: string; dash?: string }[]; total: number }) {
  const R = 70, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div>
      <div className="relative mx-auto h-48 w-48">
        <svg viewBox="0 0 180 180" className="-rotate-90" role="img" aria-label={`${total} total tasks`}>
          <circle cx="90" cy="90" r={R} fill="none" stroke="var(--z-soft)" strokeWidth="20" />
          {total > 0 && parts.map(p => {
            const len = (p.value / total) * C;
            const el = <circle key={p.label} cx="90" cy="90" r={R} fill="none" stroke={p.fill} strokeWidth="20" strokeDasharray={`${Math.max(0, len - 3)} ${C}`} strokeDashoffset={-offset} />;
            offset += len; return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <div className="text-4xl font-semibold tracking-tight">{total}</div>
          <div className={`text-xs ${muted}`}>total tasks</div>
        </div>
      </div>
      <ul className="mt-5 space-y-3 text-sm">
        {parts.map(p => (
          <li key={p.label} className="flex items-center gap-3">
            <i className="h-3 w-3 rounded-sm border border-[var(--z-fg)]" style={{ background: p.fill }} />
            <span className="flex-1">{p.label}</span>
            <b className="tabular-nums">{p.value}</b>
            <span className={`w-10 text-right tabular-nums ${muted}`}>{total ? Math.round((p.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Empty = ({ title, text, cta }: { title: string; text: string; cta?: ReactNode }) => (
  <div className="grid place-items-center rounded-xl border border-dashed border-[var(--z-line2)] px-6 py-10 text-center">
    <h3 className="font-semibold">{title}</h3>
    <p className={`mt-1 max-w-xs text-sm ${muted}`}>{text}</p>
    {cta && <div className="mt-4">{cta}</div>}
  </div>
);

export default function Dashboard() {
  const overview = useGetOverview();
  const projects = useListProjects();
  const [, setLocation] = useLocation();
  const [modal, setModal] = useState<Modal>(null);
  const [query, setQuery] = useState('');
  const qc = useQueryClient();

  useEffect(() => {
    const interval = setInterval(() => { qc.invalidateQueries(); }, 60000); // refresh every minute
    return () => clearInterval(interval);
  }, [qc]);

  const projectList = useMemo(() => ensureArray<ProjectX>(projects.data as ProjectX[]), [projects.data]);
  const shown = useMemo(
    () => projectList.filter(p => `${p.name} ${p.description ?? ''}`.toLowerCase().includes(query.toLowerCase())),
    [projectList, query],
  );

  if (overview.isLoading || projects.isLoading) return <AppShell title="Overview"><LoadingState /></AppShell>;
  if (overview.isError || projects.isError) return <AppShell title="Overview"><ErrorState retry={() => { overview.refetch(); projects.refetch(); }} /></AppShell>;

  const data = (overview.data ?? {}) as typeof overview.data & Extra;
  const open = data?.openTaskCount ?? 0;
  const done = data?.completedTaskCount ?? 0;
  const total = open + done;
  const inProgress = Math.min(data.inProgressTaskCount ?? 0, open);
  const rate = total ? Math.round((done / total) * 100) : 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const activities = data?.activities?.slice(0, 6) ?? [];
  const weekly = data.weekly ?? [];
  const deadlines = data.deadlines ?? [];
  const weekDone = weekly.reduce((s, d) => s + d.completed, 0);

  const stats = [
    { label: 'Total projects', value: data?.projectCount ?? projectList.length, note: `${shown.length} shown`, icon: FolderKanban, id: 'projects' },
    { label: 'Open tasks', value: open, note: inProgress ? `${inProgress} in progress` : 'Waiting to be done', icon: ActivityIcon, id: 'open-tasks' },
    { label: 'Total tasks', value: total, note: 'Across all projects', icon: CheckSquare, id: 'total-tasks' },
    { label: 'Completed', value: done, note: `${rate}% completion rate`, icon: CheckSquare, id: 'completed' },
    { label: 'Overdue tasks', value: data.overdueTaskCount ?? 0, note: 'Needs your attention', icon: Bell, id: 'overdue' },
    { label: 'Collaborators', value: data?.memberCount ?? 0, note: 'People in your workspace', icon: Users, id: 'collaborators' },
  ];

  const newProject = () => setModal('project');

  return (
    <AppShell activeLabel="Overview" eyebrow={today} title={`${greeting}${data.userName ? `, ${data.userName.split(' ')[0]}` : ''}`}
      subtitle="Here’s what’s moving and what needs your attention today." extra={data}
      search={{ value: query, onChange: setQuery, placeholder: 'Search projects' }} onCreate={newProject}>
      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map(s => (
          <div key={s.label} className={`${card} flex items-start justify-between p-6`}>
            <div>
              <div className={`text-sm ${muted}`}>{s.label}</div>
              <div className="mt-3 text-5xl font-semibold tracking-tight tabular-nums" data-testid={`text-stat-${s.id}`}>{s.value}</div>
              <div className={`mt-3 text-sm ${muted}`}>{s.note}</div>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--z-inv)] text-[var(--z-invfg)]"><s.icon size={17} /></span>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-5 xl:grid-cols-[1.9fr_1fr]">
        <Panel title="Weekly productivity" sub="Tasks created and completed across your workspace"
          action={<div className="rounded-xl bg-[var(--z-soft)] px-4 py-2 text-center"><div className="text-lg font-semibold leading-none">{weekDone}</div><div className={`text-[11px] ${muted}`}>completed this week</div></div>}>
          {weekly.length ? <WeeklyChart data={weekly} /> : <Empty title="No weekly data yet" text="Complete a task and your week will start to fill in." />}
        </Panel>
        <Panel title="Task distribution" sub="Current status of all workspace tasks">
          <Donut total={total} parts={[
            { label: 'Completed', value: done, fill: 'var(--z-fg)' },
            ...(inProgress ? [{ label: 'In progress', value: inProgress, fill: 'var(--z-muted)' }] : []),
            { label: inProgress ? 'Not started' : 'Open', value: open - inProgress, fill: 'var(--z-surface)' },
          ]} />
        </Panel>
      </div>

      {/* Projects + deadlines */}
      <div className="grid gap-5 xl:grid-cols-[1.9fr_1fr]">
        <Panel title="Projects in motion" sub="Your two most recently active projects"
          action={<Link href="/projects" className={`flex items-center gap-1 text-sm font-medium ${focus}`}>View all <ArrowRight size={15} /></Link>}>
          {shown.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {shown.slice(0, 2).map(p => {
                const pct = p.taskCount ? Math.round(((p.completedTaskCount ?? 0) / p.taskCount) * 100) : 0;
                return (
                  <Link key={p.id} href={`/project/${p.id}`} data-testid={`card-project-${p.id}`}
                    className={`block rounded-xl border border-[var(--z-line)] p-5 transition hover:border-[var(--z-fg)] ${focus}`}>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold">{p.name}</h3>
                      <span className="rounded-full border border-[var(--z-fg)] px-2.5 py-0.5 text-xs font-medium capitalize">{statusOf(p)}</span>
                    </div>
                    <p className={`mt-2 line-clamp-2 min-h-[2.5rem] text-sm ${muted}`}>{p.description || 'A focused space for the work ahead.'}</p>
                    <div className="mt-4 flex justify-between text-sm"><span className={muted}>Progress</span><b>{pct}%</b></div>
                    <div className="mt-2 h-2 rounded-full bg-[var(--z-line)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full bg-[var(--z-inv)]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className={`mt-4 flex justify-between border-t border-[var(--z-line)] pt-3 text-xs ${muted}`}>
                      <span>{p.taskCount} {p.taskCount === 1 ? 'task' : 'tasks'}</span>
                      <span>Updated {formatTimeAgo(p.updatedAt)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <Empty title={query ? 'No projects match your search' : 'A clear desk is a good start'}
              text={query ? 'Try a different name.' : 'Create your first project and give the next idea somewhere to land.'}
              cta={!query && <button onClick={newProject} data-testid="button-empty-project" className={`rounded-xl bg-[var(--z-inv)] px-4 py-2 text-sm font-semibold text-[var(--z-invfg)] ${focus}`}>Create a project</button>} />
          )}
        </Panel>

        <Panel title="Upcoming deadlines" sub="Open tasks ordered by due date">
          {deadlines.length ? (
            <ul className="divide-y divide-[var(--z-line)]">
              {deadlines.slice(0, 5).map(d => (
                <li key={d.id} className="flex items-start gap-3 py-3 first:pt-0">
                  <i className={`mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--z-fg)] ${d.overdue ? 'bg-[var(--z-inv)]' : 'bg-[var(--z-surface)]'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{d.title}</div>
                    <div className={`text-xs ${muted}`}>{d.project}</div>
                    <div className="mt-1 text-xs font-medium">{d.overdue ? 'Overdue' : 'Due'} · {d.due}</div>
                  </div>
                  {d.priority && <span className="rounded-md bg-[var(--z-inv)] px-2 py-0.5 text-[11px] font-medium text-[var(--z-invfg)]">{d.priority}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No deadlines" text="Tasks with due dates will line up here." />
          )}
        </Panel>
      </div>

      {/* Activity + quick actions */}
      <div className="grid gap-5 xl:grid-cols-[1.9fr_1fr]">
        <Panel title="Recent activity" sub="The latest updates from your team">
          {activities.length ? (
            <ul className="divide-y divide-[var(--z-line)]">
              {activities.map(a => (
                <li key={a.id} data-testid={`activity-${a.id}`} className="flex items-center gap-4 py-3.5 first:pt-0">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--z-inv)] text-xs font-semibold text-[var(--z-invfg)]">{initials(String(a.text).split(' ').slice(0, 2).join(' '))}</span>
                  <span className="min-w-0 flex-1 text-sm">{a.text}</span>
                  <span className={`shrink-0 text-xs ${muted}`}>{formatTimeAgo(a.time)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nothing has moved yet" text="Updates from your projects will appear here." />
          )}
        </Panel>

        <Panel title="Quick actions" sub="Keep your workspace moving">
          <div className="space-y-3">
            {[
              { t: 'Create project', s: 'Start a new initiative', i: FolderKanban, on: newProject, id: 'quick-project' },
              projectList[0] && { t: `Open ${projectList[0].name}`, s: 'Jump to your board', i: Plus, on: () => setLocation(`/project/${projectList[0].id}`), id: 'quick-board' },
              { t: 'Invite collaborator', s: 'Bring someone into Zana', i: UserPlus, on: () => setLocation('/'), id: 'quick-invite' },
            ].filter(Boolean).map((q: any) => (
              <button key={q.id} onClick={q.on} data-testid={`button-${q.id}`}
                className={`flex w-full items-center gap-4 rounded-xl border border-[var(--z-line)] p-4 text-left hover:border-[var(--z-fg)] ${focus}`}>
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-[var(--z-inv)] text-[var(--z-invfg)]"><q.i size={17} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{q.t}</span><span className={`block truncate text-xs ${muted}`}>{q.s}</span></span>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        </Panel>
      </div>

      {modal === 'project' && <NewProjectModal close={() => setModal(null)} onCreated={id => setLocation(`/project/${id}`)} />}
    </AppShell>
  );
}