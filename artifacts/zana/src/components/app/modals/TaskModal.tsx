import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useCreateTask,
  useUpdateTask,
  useGetProject,
  useListProjects,
  getGetOverviewQueryKey,
  getGetProjectQueryKey,
  getListProjectsQueryKey,
} from '@workspace/api-client-react';
import type { Member, Task, TaskInputStatus } from '@workspace/api-client-react';
import { ListChecks, X } from 'lucide-react';
import { Dropdown, focus, muted } from '@/components/app/AppShell';
import { ensureArray } from '@/lib/ensure-array';
import type { TaskWithReminder } from '@/lib/board';

type TaskModalProps = {
  projectId: string;
  task?: Task;
  initialStatus?: TaskInputStatus;
  members: Member[];
  defaultAssigneeEmail?: string;
  close: () => void;
  after: () => void;
};

const input = 'w-full rounded-xl border border-[var(--z-line2)] bg-[var(--z-surface)] px-4 text-sm font-normal text-[var(--z-fg)] placeholder:text-[var(--z-muted)] outline-none focus:border-[var(--z-fg)] focus:ring-1 focus:ring-[var(--z-fg)]';

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="text-sm font-semibold">
    <div className="mb-2">{label}</div>
    {children}
  </div>
);

// datetime-local needs local time, but the API stores UTC.
const toLocalInput = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function TaskModal({ projectId, task, initialStatus, members, defaultAssigneeEmail, close, after }: TaskModalProps) {
  const create = useCreateTask();
  const update = useUpdateTask();
  const qc = useQueryClient();
  const existing = task as (TaskWithReminder & { priority?: string }) | undefined;

  const [selectedProject, setSelectedProject] = useState(projectId);
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  // null = not chosen yet, so the default assignee applies
  const [picked, setPicked] = useState<string | null>(task ? task.assigneeId ?? '' : null);
  const [priority, setPriority] = useState(existing?.priority || 'medium');
  const [dueDate, setDueDate] = useState(toLocalInput(existing?.dueDate));
  const [reminder, setReminder] = useState(String(existing?.reminderOffsets?.[0] ?? ''));
  const [error, setError] = useState('');

  const projects = useListProjects();
  const board = useGetProject(selectedProject);
  const people = ensureArray<Member>(
    board.data?.members ?? (selectedProject === projectId ? members : []),
  ).filter(m => m.status === 'active');

  const assigneeId = picked ?? people.find(m => m.email === defaultAssigneeEmail)?.id ?? '';

  const projectOptions = ensureArray<{ id: string; name: string }>(projects.data)
    .map(p => ({ value: p.id, label: p.name }));

  const pending = create.isPending || update.isPending;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const submit = () => {
    if (!title.trim() || pending) return;
    setError('');
    const data = {
      title: title.trim(),
      description,
      status: task?.status ?? initialStatus ?? 'not_done',
      assigneeId: assigneeId || null,
      priority,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      reminderOffsets: dueDate && reminder ? [Number(reminder)] : [],
      // Cast: some of these aren't in the generated client types yet.
    } as any;
    const options = {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetProjectQueryKey(selectedProject) });
        qc.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetOverviewQueryKey() });
        after();
      },
      onError: (err: unknown) => {
        console.error('Task save failed:', err);
        setError('Could not save this task. Please try again.');
      },
    };
    if (task) update.mutate({ projectId, taskId: task.id, data }, options);
    else create.mutate({ projectId: selectedProject, data }, options);
  };

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/70 p-4" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-modal="true" aria-labelledby="task-modal-title"
        className="max-h-full w-full max-w-[640px] overflow-y-auto rounded-2xl border border-[var(--z-line)] bg-[var(--z-surface)] text-[var(--z-fg)] shadow-2xl">
        <div className="relative border-b border-[var(--z-line)] p-7">
          <button onClick={close} aria-label="Close" data-testid="button-close-task"
            className={`absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-lg hover:bg-[var(--z-soft)] ${focus}`}><X size={18} /></button>
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--z-soft)]"><ListChecks size={20} /></span>
          <h2 id="task-modal-title" className="mt-5 text-2xl font-semibold tracking-tight">{task ? 'Edit task' : 'Add a task'}</h2>
          <p className={`mt-1 text-sm ${muted}`}>Capture a clear outcome and give it an owner and a deadline.</p>
        </div>

        <div className="space-y-5 p-7">
          <Field label="Project">
            {/* A saved task can't be moved: the API has no endpoint for it. */}
            <div className={`font-normal ${task ? 'pointer-events-none opacity-60' : ''}`}>
              <Dropdown full label="Project" value={selectedProject}
                onChange={v => { setSelectedProject(v); setPicked(null); }}
                options={projectOptions.length ? projectOptions : [{ value: projectId, label: 'Loading…' }]} />
            </div>
          </Field>

          <Field label="Task title">
            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()}
              placeholder="e.g. Review launch checklist" className={`${input} h-12`} data-testid="input-task-title" />
          </Field>

          <Field label="Description">
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4}
              placeholder="Add the context needed to complete this task." className={`${input} resize-none py-3`} data-testid="input-task-description" />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Assignee">
              <div className="font-normal">
                <Dropdown full label="Assignee" value={assigneeId} onChange={setPicked}
                  options={[{ value: '', label: 'Unassigned' }, ...people.map(m => ({ value: m.id, label: m.name }))]} />
              </div>
            </Field>
            <Field label="Priority">
              <div className="font-normal">
                <Dropdown full label="Priority" value={priority} onChange={setPriority}
                  options={['Low', 'Medium', 'High', 'Urgent'].map(l => ({ value: l.toLowerCase(), label: l }))} />
              </div>
            </Field>
          </div>

          <Field label="Due date">
            <input type="datetime-local" value={dueDate} onChange={e => setDueDate(e.target.value)}
              className={`${input} h-12`} data-testid="input-task-due" />
          </Field>

          {dueDate && (
            <Field label="Remind me">
              <div className="font-normal">
                <Dropdown full up label="Reminder" value={reminder} onChange={setReminder}
                  options={[
                    { value: '', label: 'No reminder' },
                    { value: '15', label: '15 minutes before' },
                    { value: '60', label: '1 hour before' },
                    { value: '1440', label: '1 day before' },
                  ]} />
              </div>
            </Field>
          )}

          {error && <p role="alert" className="text-sm font-medium text-red-500">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[var(--z-line)] p-6">
          <button onClick={close} data-testid="button-cancel-task"
            className={`h-11 rounded-xl px-5 text-sm font-medium hover:bg-[var(--z-soft)] ${focus}`}>Cancel</button>
          <button onClick={submit} disabled={!title.trim() || pending} data-testid="button-save-task"
            className={`h-11 rounded-xl bg-[var(--z-inv)] px-6 text-sm font-semibold text-[var(--z-invfg)] hover:opacity-80 disabled:opacity-50 ${focus}`}>
            {pending ? 'Saving…' : task ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </div>
    </div>
  );
}