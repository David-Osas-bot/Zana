import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCreateProject, useDeleteProject } from '@workspace/api-client-react';
import type { Project } from '@workspace/api-client-react';
import {
    Activity as ActivityIcon, Bell, Check, CheckSquare, ChevronDown, FolderKanban, FolderPlus, LayoutGrid, LogOut, Menu, Moon,
    PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, Sun, Trash2, TriangleAlert, Users, X, Zap,
} from 'lucide-react';
import { Link } from 'wouter';
import { useSession } from '@/hooks/use-session';

/* ---------- Optional fields: rendered only when the API returns them ---------- */
export type ProjectX = Project & { completedTaskCount?: number; status?: string; members?: string[] };
export type Extra = {
    userName?: string; workspaceName?: string; userEmail?: string;
    inProgressTaskCount?: number; overdueTaskCount?: number; activeProjectCount?: number;
    weekly?: { day: string; created: number; completed: number }[];
    deadlines?: { id: string | number; title: string; project: string; due: string; priority?: string; overdue?: boolean }[];
};

/* ---------- Theme tokens: pure black / white / gray. Text and surface are always paired for contrast. ---------- */
const themeCss = `.zana-app{--z-bg:#f5f5f5;--z-surface:#fff;--z-fg:#000;--z-muted:#525252;--z-line:#e5e5e5;--z-line2:#a3a3a3;--z-soft:#f0f0f0;--z-inv:#000;--z-invfg:#fff;color-scheme:light}
.zana-app[data-theme=dark]{--z-bg:#000;--z-surface:#0a0a0a;--z-fg:#fff;--z-muted:#a3a3a3;--z-line:#262626;--z-line2:#525252;--z-soft:#171717;--z-inv:#fff;--z-invfg:#000;color-scheme:dark}`;
export const ThemeStyle = () => <style>{themeCss}</style>;

/* ---------- Black & white tokens: text/background are always explicit, never inherited from a theme ---------- */
export const card = 'rounded-2xl border border-[var(--z-line)] bg-[var(--z-surface)] text-[var(--z-fg)] shadow-[0_1px_0_rgba(0,0,0,0.04)]';
export const muted = 'text-[var(--z-muted)]';
export const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--z-fg)]';
export const initials = (s = '') => s.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '··';

/** Uses the API's status when present; otherwise derives it from task progress. */
export const statusOf = (p: ProjectX) =>
    p.status ? p.status.toLowerCase() : p.taskCount > 0 && (p.completedTaskCount ?? 0) >= p.taskCount ? 'completed' : 'active';

const nav = [
    { label: 'Overview', href: '/', icon: LayoutGrid, section: 'Workspace' },
    { label: 'My tasks', href: '/', icon: CheckSquare, section: 'Workspace' },
    { label: 'Projects', href: '/projects', icon: FolderKanban, section: 'Workspace' },
    { label: 'Team members', href: '/', icon: Users, section: 'Organization' },
    { label: 'Activity', href: '/', icon: ActivityIcon, section: 'Organization' },
    { label: 'Settings', href: '/', icon: Settings, section: 'Organization' },
];

function Sidebar({ open, close, extra, collapsed, activeLabel, theme, onToggleTheme, onLogout, loggingOut }: { onLogout: () => void; loggingOut: boolean; open: boolean; close: () => void; extra: Extra; collapsed: boolean; activeLabel: string; theme: 'light' | 'dark'; onToggleTheme: () => void }) {
    // On desktop the sidebar collapses to an icon rail; on mobile it is a slide-in drawer.
    const fade = `whitespace-nowrap transition-opacity duration-200 ${collapsed ? 'lg:pointer-events-none lg:opacity-0' : 'opacity-100 delay-100'}`;
    return (
        <>
            <div className={`fixed inset-0 z-30 bg-black/60 transition-opacity duration-300 lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} onClick={close} aria-hidden />
            <aside
                className={`fixed inset-y-0 left-0 z-40 flex h-screen w-72 flex-col overflow-y-auto overflow-x-hidden lg:overflow-hidden border-r border-neutral-800 bg-black px-4 py-5 text-white transition-[transform,width] duration-300 ease-in-out lg:sticky lg:top-0 lg:translate-x-0 lg:self-start ${open ? 'translate-x-0' : '-translate-x-full'} ${collapsed ? 'lg:w-[84px]' : 'lg:w-72'}`}
            >
                <div className="flex items-center justify-between pl-[6px]">
                    <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-black"><Zap size={18} fill="currentColor" /></span>
                        <div className={fade}>
                            <div className="text-lg font-semibold leading-none text-white">zana</div>
                            <div className="mt-1 text-[11px] tracking-wide text-neutral-400">Work, in flow</div>
                        </div>
                    </div>
                    <button className={`lg:hidden ${focus}`} onClick={close} aria-label="Close menu"><X size={18} /></button>
                </div>

                <button title={extra.workspaceName ?? 'Personal workspace'} className={`mt-6 flex items-center gap-3 rounded-xl border border-neutral-800 p-2 text-left ${focus}`}>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-neutral-800 text-xs font-semibold text-white">{initials(extra.workspaceName ?? 'Workspace')}</span>
                    <span className={`min-w-0 flex-1 ${fade}`}>
                        <span className="block truncate text-sm font-medium text-white">{extra.workspaceName ?? 'Personal workspace'}</span>
                        <span className="block text-xs text-neutral-400">Workspace</span>
                    </span>
                    <ChevronDown size={16} className={`mr-1 shrink-0 text-neutral-400 ${fade}`} />
                </button>

                <nav className="mt-6 flex-1">
                    {['Workspace', 'Organization'].map(section => (
                        <div key={section} className="mb-5">
                            <div className={`mb-2 h-4 px-3 text-xs font-medium tracking-wide text-neutral-400 ${fade}`}>{section}</div>
                            {nav.filter(n => n.section === section).map(n => {
                                const active = n.label === activeLabel;
                                return (
                                    <Link key={n.label} href={n.href} title={n.label}
                                        className={`mb-1 flex items-center gap-3 rounded-xl px-[17px] py-2.5 text-sm ${focus} ${active ? 'bg-white font-semibold text-black' : 'text-neutral-200 hover:bg-neutral-900'}`}>
                                        <n.icon size={17} className="shrink-0" /> <span className={fade}>{n.label}</span>
                                    </Link>
                                );
                            })}
                        </div>
                    ))}
                </nav>

                <div className={`mb-3 rounded-xl border border-neutral-800 p-4 ${fade}`}>
                    <div className="flex items-center gap-2 text-sm font-medium text-white"><Bell size={15} /> Stay in the loop</div>
                    <p className="mt-1 text-xs text-neutral-400">See what your team has done lately.</p>
                    <Link href="/" className={`mt-2 inline-block text-xs font-semibold text-white underline underline-offset-4 ${focus}`}>Review activity</Link>
                </div>

                <button onClick={onToggleTheme} className={`mb-3 flex items-center gap-3 rounded-xl border border-neutral-800 px-[17px] py-2.5 text-sm text-neutral-200 hover:bg-neutral-900 sm:hidden ${focus}`}>
                    {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}<span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
                </button>

                <div className="border-t border-neutral-800 pt-4">
                    <button onClick={onLogout} disabled={loggingOut} title="Log out" data-testid="button-logout"
                        className={`flex w-full items-center gap-3 rounded-xl px-[17px] py-2.5 text-sm text-neutral-200 hover:bg-neutral-900 disabled:opacity-50 ${focus}`}>
                        <LogOut size={17} className="shrink-0" /><span className={fade}>{loggingOut ? 'Logging out…' : 'Log out'}</span>
                    </button>
                </div>
            </aside>
        </>
    );
}

export function Dropdown({ value, onChange, options, label, icon, full, up, sm, end }: {
    value: string; onChange: (v: string) => void; label: string; icon?: ReactNode; full?: boolean; up?: boolean; sm?: boolean; end?: boolean;
    options: { value: string; label: string; hint?: string | number }[];
}) {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const ref = useRef<HTMLDivElement>(null);
    const selected = options.find(o => o.value === value) ?? options[0];

    useEffect(() => {
        if (!open) return;
        const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [open]);

    const pick = (v: string) => { onChange(v); setOpen(false); };
    const onKey = (e: { key: string; preventDefault: () => void }) => {
        if (e.key === 'Escape') return setOpen(false);
        if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return;
        e.preventDefault();
        if (!open) { setActive(Math.max(0, options.findIndex(o => o.value === value))); return setOpen(true); }
        if (e.key === 'ArrowDown') setActive(i => (i + 1) % options.length);
        else if (e.key === 'ArrowUp') setActive(i => (i - 1 + options.length) % options.length);
        else pick(options[active].value);
    };

    return (
        <div ref={ref} className={`relative ${full ? 'w-full' : ''}`} onKeyDown={onKey}>
            <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(o => !o)}
                className={`flex ${sm ? 'h-10 px-3 text-[13px]' : 'h-12 px-4 text-sm'} items-center gap-2.5 whitespace-nowrap rounded-xl border bg-[var(--z-surface)] text-[var(--z-fg)] transition hover:border-[var(--z-fg)] ${open ? 'border-[var(--z-fg)]' : 'border-[var(--z-line2)]'} ${full ? 'w-full' : ''} ${focus}`}>
                {icon && <span className={muted}>{icon}</span>}
                <span className="flex-1 truncate text-left">{selected.label}</span>
                <ChevronDown size={16} className={`${muted} transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <ul role="listbox" className={`absolute z-50 w-max min-w-full max-w-[calc(100vw-2rem)] ${end ? 'right-0 sm:left-0 sm:right-auto' : 'left-0'} rounded-xl border border-[var(--z-line)] bg-[var(--z-surface)] p-1.5 shadow-xl ${up ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
                    {options.map((o, i) => (
                        <li key={o.value} role="option" aria-selected={o.value === value}>
                            <button type="button" onMouseEnter={() => setActive(i)} onClick={() => pick(o.value)}
                                className={`flex w-full items-center gap-6 rounded-lg px-3 py-2.5 text-left text-sm text-[var(--z-fg)] ${i === active ? 'bg-[var(--z-soft)]' : ''} ${o.value === value ? 'font-semibold' : ''}`}>
                                <span className="flex-1">{o.label}</span>
                                {o.hint !== undefined && <span className={`text-xs tabular-nums ${muted}`}>{o.hint}</span>}
                                <Check size={15} className={o.value === value ? '' : 'invisible'} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function DeleteIconButton({ onClick, label = 'Delete project' }: { onClick: () => void; label?: string }) {
    return (
        <button type="button" onClick={onClick} aria-label={label} title={label} data-testid="button-delete-project"
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] text-[var(--z-fg)] transition hover:border-[var(--z-fg)] hover:bg-[var(--z-soft)] ${focus}`}>
            <Trash2 size={17} />
        </button>
    );
}

export function DeleteProjectDialog({ project, taskCount, close, onDeleted }: {
    project: { id: string | number; name: string }; taskCount?: number; close: () => void; onDeleted?: () => void;
}) {
    const qc = useQueryClient();
    const del = useDeleteProject();
    const [typed, setTyped] = useState('');
    const [error, setError] = useState('');
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !del.isPending && close();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [close, del.isPending]);
    const ok = typed.trim().toLowerCase() === project.name.trim().toLowerCase();

    const submit = () => {
        if (!ok || del.isPending) return;
        setError('');
        // Sends the id under both common parameter names so it matches your generated client.
        del.mutate({ projectId: project.id, id: project.id } as any, {
            onSuccess: () => { onDeleted?.(); close(); qc.invalidateQueries(); },
            onError: () => setError('We couldn’t delete this project. Please try again.'),
        });
    };

    return (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4" onMouseDown={e => e.target === e.currentTarget && !del.isPending && close()}>
            <div role="alertdialog" aria-modal="true" aria-labelledby="dp-title"
                className="w-full max-w-[520px] rounded-2xl border border-[var(--z-line)] bg-[var(--z-surface)] p-8 text-[var(--z-fg)] shadow-2xl">
                <span className="grid h-12 w-12 place-items-center rounded-xl border-2 border-[var(--z-fg)]"><TriangleAlert size={20} /></span>
                <h2 id="dp-title" className="mt-5 text-2xl font-semibold tracking-tight">Delete “{project.name}”?</h2>
                <p className="mt-2 text-sm text-[var(--z-muted)]">
                    This permanently removes the project{taskCount ? ` and its ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}` : ''}. This can’t be undone.
                </p>
                <label className="mt-6 block text-sm font-medium">Type <b>{project.name}</b> to confirm
                    <input autoFocus value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} placeholder={project.name}
                        className={`${field} mt-2 font-normal`} />
                </label>
                {error && <p role="alert" className="mt-3 text-sm font-medium">{error}</p>}
                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={close} disabled={del.isPending} className={`h-11 rounded-xl px-5 text-sm font-medium hover:bg-[var(--z-soft)] ${focus}`}>Cancel</button>
                    <button onClick={submit} disabled={!ok || del.isPending} data-testid="button-confirm-delete"
                        className={`flex h-11 items-center gap-2 rounded-xl bg-[var(--z-inv)] px-5 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40 ${focus}`}>
                        <Trash2 size={15} />{del.isPending ? 'Deleting…' : 'Delete permanently'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export function AppShell({ eyebrow, title, subtitle, extra = {}, search, onCreate, activeLabel = 'Overview', children }: {
    eyebrow?: string; title: string; subtitle?: string; extra?: Extra; activeLabel?: string; children: ReactNode; onCreate?: () => void;
    search?: { value: string; onChange: (v: string) => void; placeholder?: string };
}) {
    const [theme, setTheme] = useState<'light' | 'dark'>(() => {
        try { return localStorage.getItem('zana-theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
    });
    useEffect(() => { try { localStorage.setItem('zana-theme', theme); } catch { /* storage unavailable */ } }, [theme]);
    const [menu, setMenu] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const qc = useQueryClient();
    // Reuses whatever logout your session hook already exposes.
    const session = useSession() as unknown as Record<string, any>;
    const [loggingOut, setLoggingOut] = useState(false);
    const signOut = async () => {
        const fn = session.logout ?? session.signOut ?? session.logOut;
        if (typeof fn !== 'function') return window.alert('Log out is not connected yet.');
        setLoggingOut(true);
        try { await fn(); qc.clear(); window.location.assign('/signin'); }
        catch { setLoggingOut(false); window.alert('Could not log out. Please try again.'); }
    };
    const toggleTheme = () => setTheme(t => (t === 'dark' ? 'light' : 'dark'));
    const next = theme === 'dark' ? 'light' : 'dark';
    const iconBtn = `h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] text-[var(--z-fg)] hover:bg-[var(--z-soft)] sm:h-11 sm:w-11 ${focus}`;

    return (
        <div className="zana-app flex min-h-screen bg-[var(--z-bg)] text-[var(--z-fg)] antialiased" data-theme={theme}>
            <ThemeStyle />
            <Sidebar open={menu} close={() => setMenu(false)} extra={extra} collapsed={collapsed} activeLabel={activeLabel} theme={theme} onToggleTheme={toggleTheme} onLogout={signOut} loggingOut={loggingOut} />
            <div className="min-w-0 flex-1">
                <header className="sticky top-0 z-20 border-b border-[var(--z-line)] bg-[var(--z-surface)] text-[var(--z-fg)]">
                    <div className="flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-5 sm:py-4 lg:px-8">
                        <button className={`grid lg:hidden ${iconBtn}`} onClick={() => setMenu(true)} aria-label="Open menu"><Menu size={18} /></button>
                        <button className={`hidden h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] text-[var(--z-fg)] transition hover:border-[var(--z-fg)] hover:bg-[var(--z-soft)] lg:grid ${focus}`}
                            onClick={() => setCollapsed(c => !c)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
                            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
                        </button>
                        <div className="min-w-0 flex-1 pl-1 sm:pl-0">
                            {eyebrow && <div className={`truncate text-[11px] sm:text-xs ${muted}`}>{eyebrow}</div>}
                            <h1 className="truncate text-lg font-semibold leading-tight tracking-tight sm:text-2xl">{title}</h1>
                            {subtitle && <p className={`hidden truncate text-sm sm:block ${muted}`}>{subtitle}</p>}
                        </div>
                        {search && (
                            <>
                                <label className="relative hidden md:block">
                                    <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
                                    <input value={search.value} onChange={e => search.onChange(e.target.value)} placeholder={search.placeholder ?? 'Search'}
                                        className={`h-11 w-64 rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] pl-9 pr-3 text-sm text-[var(--z-fg)] placeholder:text-[var(--z-muted)] ${focus}`} />
                                </label>
                                <button className={`grid md:hidden ${iconBtn}`} onClick={() => setSearchOpen(o => !o)} aria-label="Search" aria-expanded={searchOpen}><Search size={17} /></button>
                            </>
                        )}
                        <button onClick={toggleTheme} className={`hidden sm:grid ${iconBtn}`} title={`Switch to ${next} mode`} aria-label={`Switch to ${next} mode`}>
                            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
                        </button>
                        <button className={`grid ${iconBtn}`} aria-label="Notifications"><Bell size={17} /></button>
                        {onCreate && (
                            <button onClick={onCreate} data-testid="button-new-project" aria-label="Create project"
                                className={`flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--z-inv)] text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 sm:h-11 sm:w-auto sm:px-5 ${focus}`}>
                                <Plus size={17} /><span className="hidden sm:inline">Create project</span>
                            </button>
                        )}
                    </div>
                    {search && searchOpen && (
                        <div className="border-t border-[var(--z-line)] px-4 py-3 md:hidden">
                            <label className="relative block">
                                <Search size={16} className={`absolute left-4 top-1/2 -translate-y-1/2 ${muted}`} />
                                <input autoFocus value={search.value} onChange={e => search.onChange(e.target.value)} placeholder={search.placeholder ?? 'Search'}
                                    className={`h-11 w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] pl-10 pr-4 text-sm text-[var(--z-fg)] placeholder:text-[var(--z-muted)] ${focus}`} />
                            </label>
                        </div>
                    )}
                </header>
                <main className="mx-auto max-w-[1400px] space-y-4 p-4 sm:space-y-5 sm:p-5 lg:p-8">{children}</main>
            </div>
        </div>
    );
}

export const field = 'h-12 w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] px-4 text-sm text-[var(--z-fg)] placeholder:text-[var(--z-muted)] outline-none focus:border-[var(--z-fg)] focus:ring-1 focus:ring-[var(--z-fg)]';

export function NewProjectModal({ close, onCreated }: { close: () => void; onCreated: (id: string | number) => void }) {
    const qc = useQueryClient();
    const create = useCreateProject();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [status, setStatus] = useState('Active');
    const [targetDate, setTargetDate] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [close]);

    const submit = () => {
        if (!name.trim()) return setError('Give your project a name.');
        setError('');
        // Adjust this payload if your API expects different field names.
        const data = { name: name.trim(), description: description.trim(), status: status.toLowerCase(), targetDate: targetDate || undefined };
        create.mutate({ data } as any, {
            onSuccess: (p: any) => { qc.invalidateQueries(); close(); onCreated(p.id); },
            onError: () => setError('We couldn’t create the project. Check your connection and try again.'),
        });
    };

    return (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4" onMouseDown={e => e.target === e.currentTarget && close()}>
            <div role="dialog" aria-modal="true" aria-labelledby="np-title"
                className="max-h-full w-full max-w-[640px] overflow-y-auto rounded-2xl border border-[var(--z-line)] bg-[var(--z-surface)] text-[var(--z-fg)] shadow-2xl">
                <div className="relative border-b border-[var(--z-line)] p-8">
                    <button onClick={close} aria-label="Close" className={`absolute right-6 top-6 grid h-9 w-9 place-items-center rounded-lg hover:bg-[var(--z-soft)] ${focus}`}><X size={18} /></button>
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--z-inv)] text-[var(--z-invfg)]"><FolderPlus size={20} /></span>
                    <h2 id="np-title" className="mt-5 text-2xl font-semibold tracking-tight">Create a new project</h2>
                    <p className="mt-1 text-sm text-[var(--z-muted)]">Set the foundation now. You can refine the details as work evolves.</p>
                </div>

                <div className="space-y-5 p-8">
                    <label className="block text-sm font-medium">Project name
                        <input autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()}
                            placeholder="e.g. Spring product launch" className={`${field} mt-2 font-normal`} />
                    </label>
                    <label className="block text-sm font-medium">Description
                        <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4}
                            placeholder="What is this project setting out to achieve?" className={`${field} mt-2 h-auto resize-none py-3 font-normal`} />
                    </label>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <div className="block text-sm font-medium">Status
                            <div className="mt-2 font-normal"><Dropdown full up label="Status" value={status} onChange={setStatus} options={['Planning', 'Active', 'On hold'].map(o => ({ value: o, label: o }))} /></div>
                        </div>
                        <label className="block text-sm font-medium">Target date
                            <input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} className={`${field} mt-2 font-normal`} />
                        </label>
                    </div>
                    {error && <p role="alert" className="text-sm font-medium">{error}</p>}
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-[var(--z-line)] p-6">
                    <button onClick={close} className={`h-11 rounded-xl px-5 text-sm font-medium hover:bg-[var(--z-soft)] ${focus}`}>Cancel</button>
                    <button onClick={submit} disabled={create.isPending} data-testid="button-submit-project"
                        className={`h-11 rounded-xl bg-[var(--z-inv)] px-6 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 disabled:opacity-50 ${focus}`}>
                        {create.isPending ? 'Creating…' : 'Create project'}
                    </button>
                </div>
            </div>
        </div>
    );
}