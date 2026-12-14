import { useState, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { useGetMe, useGetOverview } from '@workspace/api-client-react';
import { Bell, Building2, Check, RotateCcw, User } from 'lucide-react';
import { AppShell, NewProjectModal, card, focus, initials, muted, type Extra } from '@/components/app/AppShell';
import { LoadingState } from '@/components/app/LoadingState';
import { ErrorState } from '@/components/app/ErrorState';
import { AvatarPicker } from '@/components/app/UserAvatar';

// The API has no settings endpoints yet, so these are saved in this browser only.
const NAME_KEY = 'zana-workspace-name';
const NOTIFY_KEY = 'zana-notifications';
const DEFAULT_NAME = 'Personal workspace';
const defaults = { tasks: true, projects: true, digest: false };

const loadName = () => {
    try { return localStorage.getItem(NAME_KEY) || DEFAULT_NAME; } catch { return DEFAULT_NAME; }
};
const loadNotify = (): typeof defaults => {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(NOTIFY_KEY) ?? '{}') }; } catch { return defaults; }
};
const store = (key: string, value: string) => {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
};

const notifications = [
    { key: 'tasks', title: 'Task notifications', text: 'Assignments, approaching deadlines, and task completions.' },
    { key: 'projects', title: 'Project updates', text: 'New projects, status changes, and project activity.' },
    { key: 'digest', title: 'Weekly digest', text: 'A Monday summary of progress and upcoming deadlines.' },
] as const;

const input = 'mt-2 h-12 w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] px-4 text-sm font-normal text-[var(--z-fg)] outline-none focus:border-[var(--z-fg)] focus:ring-1 focus:ring-[var(--z-fg)] read-only:bg-[var(--z-soft)] read-only:text-[var(--z-muted)]';
const secondary = `flex h-11 items-center gap-2 rounded-xl border border-[var(--z-line2)] px-5 text-sm font-semibold hover:bg-[var(--z-soft)] ${focus}`;

const Section = ({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children: ReactNode }) => (
    <section className={card}>
        <header className="flex items-center gap-4 border-b border-[var(--z-line)] p-6">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--z-soft)]">{icon}</span>
            <div>
                <h2 className="font-semibold">{title}</h2>
                <p className={`text-xs ${muted}`}>{text}</p>
            </div>
        </header>
        <div className="p-6">{children}</div>
    </section>
);

export default function Settings() {
    const me = useGetMe();
    const overview = useGetOverview();
    const [, setLocation] = useLocation();
    const [saved, setSaved] = useState(loadName);
    const [name, setName] = useState(saved);
    const [message, setMessage] = useState('');
    const [notify, setNotify] = useState(loadNotify);
    const [confirming, setConfirming] = useState(false);
    const [creating, setCreating] = useState(false);

    const shellProps = {
        activeLabel: 'Settings',
        eyebrow: 'Workspace preferences',
        title: 'Settings',
        subtitle: 'Manage your workspace, profile, and notifications.',
        extra: { ...(overview.data ?? {}), workspaceName: saved, userName: me.data?.name, userEmail: me.data?.email } as Extra,
    };

    if (me.isLoading) return <AppShell {...shellProps}><LoadingState /></AppShell>;
    if (me.isError || !me.data) return <AppShell {...shellProps}><ErrorState retry={() => me.refetch()} /></AppShell>;

    const saveName = () => {
        const next = name.trim();
        if (!next) return setMessage('Give your workspace a name.');
        if (!store(NAME_KEY, next)) return setMessage('This browser blocked saving.');
        setSaved(next);
        setName(next);
        setMessage('Saved');
    };

    const toggle = (key: keyof typeof defaults) => {
        const next = { ...notify, [key]: !notify[key] };
        setNotify(next);
        store(NOTIFY_KEY, JSON.stringify(next));
    };

    const reset = () => {
        try { [NAME_KEY, NOTIFY_KEY].forEach(k => localStorage.removeItem(k)); } catch { /* storage unavailable */ }
        setSaved(DEFAULT_NAME);
        setName(DEFAULT_NAME);
        setNotify(defaults);
        setMessage('');
        setConfirming(false);
    };

    return (
        <AppShell {...shellProps} onCreate={() => setCreating(true)}>
            <div className="mx-auto max-w-4xl space-y-6">
                <Section icon={<Building2 size={18} />} title="Workspace" text="The name shown in your sidebar on this browser.">
                    <label className="block text-sm font-semibold">Workspace name
                        <input value={name} onChange={e => { setName(e.target.value); setMessage(''); }} onKeyDown={e => e.key === 'Enter' && saveName()} className={input} />
                    </label>
                    <div className="mt-5 flex items-center justify-end gap-4 border-t border-[var(--z-line)] pt-5">
                        <span role="status" className={`text-sm ${muted}`}>{message}</span>
                        <button onClick={saveName} disabled={name.trim() === saved}
                            className={`flex h-11 items-center gap-2 rounded-xl bg-[var(--z-inv)] px-5 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 disabled:opacity-50 ${focus}`}>
                            <Check size={16} /> Save workspace
                        </button>
                    </div>
                </Section>

                <Section icon={<User size={18} />} title="Personal profile" text="Your details for assignments and activity.">
                    <AvatarPicker email={me.data.email} name={me.data.name} />
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                        <label className="block text-sm font-semibold">Full name
                            <input readOnly value={me.data.name} className={input} />
                        </label>
                        <label className="block text-sm font-semibold">Email address
                            <input readOnly value={me.data.email} className={input} />
                        </label>
                    </div>
                    <p className={`mt-4 text-xs ${muted}`}>These come from your account and can’t be edited yet.</p>
                </Section>

                <Section icon={<Bell size={18} />} title="Notifications" text="Choose which updates are useful to you.">
                    <div className="-my-4 divide-y divide-[var(--z-line)]">
                        {notifications.map(n => (
                            <div key={n.key} className="flex items-center justify-between gap-4 py-4">
                                <div>
                                    <div className="text-sm font-semibold">{n.title}</div>
                                    <p className={`mt-1 text-xs ${muted}`}>{n.text}</p>
                                </div>
                                <button role="switch" aria-checked={notify[n.key]} aria-label={n.title} onClick={() => toggle(n.key)}
                                    className={`flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition ${focus} ${notify[n.key] ? 'justify-end border-[var(--z-inv)] bg-[var(--z-inv)]' : 'justify-start border-[var(--z-line2)] bg-[var(--z-soft)]'}`}>
                                    <span className={`h-4 w-4 rounded-full ${notify[n.key] ? 'bg-[var(--z-invfg)]' : 'bg-[var(--z-muted)]'}`} />
                                </button>
                            </div>
                        ))}
                    </div>
                </Section>

                <section className={`${card} flex flex-wrap items-center justify-between gap-4 p-6`}>
                    <div>
                        <h2 className="font-semibold">Reset preferences</h2>
                        <p className={`mt-1 text-sm ${muted}`}>Restore the default workspace name and notification choices. Projects and tasks aren’t touched.</p>
                    </div>
                    {confirming ? (
                        <div className="flex gap-2">
                            <button onClick={() => setConfirming(false)} className={secondary}>Cancel</button>
                            <button onClick={reset} className={`${secondary} text-red-500`}>Yes, reset</button>
                        </div>
                    ) : (
                        <button onClick={() => setConfirming(true)} className={`${secondary} text-red-500`}><RotateCcw size={16} /> Reset</button>
                    )}
                </section>
            </div>

            {creating && <NewProjectModal close={() => setCreating(false)} onCreated={id => setLocation(`/project/${id}`)} />}
        </AppShell>
    );
}