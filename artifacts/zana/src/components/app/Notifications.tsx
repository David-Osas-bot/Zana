import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'wouter';
import { useGetOverview } from '@workspace/api-client-react';
import type { Activity } from '@workspace/api-client-react';
import { Bell, ChevronRight } from 'lucide-react';
import { ensureArray } from '@/lib/ensure-array';
import { formatTimeAgo } from '@/lib/utils';

const KEY = 'zana-read-activity';
const EVENT = 'zana-read-change';

const subscribe = (onChange: () => void) => {
    window.addEventListener(EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
        window.removeEventListener(EVENT, onChange);
        window.removeEventListener('storage', onChange);
    };
};
const snapshot = () => {
    try { return localStorage.getItem(KEY) ?? '[]'; } catch { return '[]'; }
};

/** One source of truth for the bell, the sidebar and the Activity page. */
export function useUnreadActivity() {
    const overview = useGetOverview();
    const raw = useSyncExternalStore(subscribe, snapshot);
    let read: string[] = [];
    try { read = ensureArray<string>(JSON.parse(raw)); } catch { /* ignore bad data */ }

    const activities = ensureArray<Activity>(overview.data?.activities);
    const unread = activities.filter(a => !read.includes(a.id)).length;
    const markAllRead = () => {
        try {
            localStorage.setItem(KEY, JSON.stringify(activities.map(a => a.id)));
            window.dispatchEvent(new Event(EVENT));
        } catch { /* storage unavailable */ }
    };
    return { activities, read, unread, markAllRead };
}

const when = (time: string) => (/^\d{4}-\d{2}-\d{2}/.test(time) ? formatTimeAgo(time) : time);

export function NotificationBell({ className }: { className: string }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const { activities, read, unread, markAllRead } = useUnreadActivity();

    useEffect(() => {
        if (!open) return;
        const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', away);
        document.addEventListener('keydown', esc);
        return () => {
            document.removeEventListener('mousedown', away);
            document.removeEventListener('keydown', esc);
        };
    }, [open]);

    return (
        <div ref={ref} className="relative shrink-0">
            <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} className={`relative ${className}`}>
                <Bell size={17} />
                {unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--z-fg)]" />}
            </button>

            {open && (
                <div className="fixed inset-x-3 top-20 z-50 rounded-2xl border border-[var(--z-line)] bg-[var(--z-surface)] text-[var(--z-fg)] shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[420px]">
                    <div className="flex items-start justify-between p-5">
                        <div>
                            <h2 className="font-semibold">Notifications</h2>
                            <p className="text-xs text-[var(--z-muted)]">{unread} unread {unread === 1 ? 'update' : 'updates'}</p>
                        </div>
                        {unread > 0 && <button onClick={markAllRead} className="text-xs font-semibold hover:underline">Mark all read</button>}
                    </div>

                    <ul className="max-h-[50vh] overflow-y-auto">
                        {activities.slice(0, 4).map(a => (
                            <li key={a.id}>
                                <Link href="/activity" onClick={() => setOpen(false)} className="flex items-start gap-3 px-5 py-3 hover:bg-[var(--z-soft)]">
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm">{a.text}</span>
                                        <span className="mt-1 block text-xs text-[var(--z-muted)]">{when(a.time)}</span>
                                    </span>
                                    {!read.includes(a.id) && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--z-fg)]" />}
                                </Link>
                            </li>
                        ))}
                        {!activities.length && <li className="px-5 py-6 text-center text-sm text-[var(--z-muted)]">You’re all caught up.</li>}
                    </ul>

                    <Link href="/activity" onClick={() => setOpen(false)}
                        className="flex items-center justify-center gap-2 border-t border-[var(--z-line)] p-4 text-sm font-semibold hover:bg-[var(--z-soft)]">
                        View all activity <ChevronRight size={15} />
                    </Link>
                </div>
            )}
        </div>
    );
}