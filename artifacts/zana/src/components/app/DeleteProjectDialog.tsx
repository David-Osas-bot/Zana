import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useDeleteProject } from '@workspace/api-client-react';
import { Trash2, X } from 'lucide-react';
import { useRoute } from 'wouter';
import { focus } from '@/components/app/AppShell';

export function DeleteProjectDialog({ project, taskCount = 0, close, onDeleted }: {
    project: { id: string | number; name: string };
    taskCount?: number;
    close: () => void;
    onDeleted?: () => void;
}) {
    const qc = useQueryClient();
    const del = useDeleteProject();
    // The board page may not pass an id on `project`, so fall back to the id in the URL.
    const [, route] = useRoute('/project/:id');
    const projectId = project.id ?? route?.id;
    const [error, setError] = useState('');

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [close]);

    const confirm = () => {
        setError('');
        // Generated hooks name the path param differently (id / projectId), so send both.
        if (projectId === undefined || projectId === null || projectId === '') {
            setError('This project has no id, so it can’t be deleted. Reload the page and try again.');
            return;
        }
        del.mutate({ id: projectId, projectId } as any, {
            onSuccess: () => { qc.invalidateQueries(); close(); onDeleted?.(); },
            onError: (err: any) => {
                console.error('Delete project failed:', err);
                const status = err?.status ?? err?.response?.status;
                const detail = err?.data?.message ?? err?.data?.error ?? err?.message;
                setError(`We couldn’t delete the project${status ? ` (error ${status})` : ''}${detail ? `: ${detail}` : '. Check your connection and try again.'}`);
            },
        });
    };

    return (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4" onMouseDown={e => e.target === e.currentTarget && close()}>
            <div role="alertdialog" aria-modal="true" aria-labelledby="dp-title"
                className="w-full max-w-[480px] rounded-2xl border border-[var(--z-line)] bg-[var(--z-surface)] text-[var(--z-fg)] shadow-2xl">
                <div className="relative p-8">
                    <button onClick={close} aria-label="Close" className={`absolute right-6 top-6 grid h-9 w-9 place-items-center rounded-lg hover:bg-[var(--z-soft)] ${focus}`}><X size={18} /></button>
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--z-inv)] text-[var(--z-invfg)]"><Trash2 size={20} /></span>
                    <h2 id="dp-title" className="mt-5 text-2xl font-semibold tracking-tight">Delete “{project.name}”?</h2>
                    <p className="mt-2 text-sm text-[var(--z-muted)]">
                        {taskCount > 0
                            ? `This permanently deletes the project and its ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}. This can’t be undone.`
                            : 'This permanently deletes the project. This can’t be undone.'}
                    </p>
                    {error && <p role="alert" className="mt-4 text-sm font-medium">{error}</p>}
                </div>
                <div className="flex items-center justify-end gap-3 border-t border-[var(--z-line)] p-6">
                    <button onClick={close} className={`h-11 rounded-xl px-5 text-sm font-medium hover:bg-[var(--z-soft)] ${focus}`}>Cancel</button>
                    <button onClick={confirm} disabled={del.isPending} data-testid="button-confirm-delete-project"
                        className={`h-11 rounded-xl bg-[var(--z-inv)] px-6 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 disabled:opacity-50 ${focus}`}>
                        {del.isPending ? 'Deleting…' : 'Delete project'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default DeleteProjectDialog;