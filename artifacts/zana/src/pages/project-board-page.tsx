import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams } from 'wouter';
import {
    useGetProject,
    useGetOverview,
    useUpdateTask,
    getGetProjectQueryKey,
    getGetOverviewQueryKey,
    getListProjectsQueryKey,
} from '@workspace/api-client-react';
import type { Member, Task, TaskStatus } from '@workspace/api-client-react';
import { AppShell, type Extra } from '@/components/app/AppShell';
import { LoadingState } from '@/components/app/LoadingState';
import { ErrorState } from '@/components/app/ErrorState';
import { TaskModal } from '@/components/app/modals/TaskModal';
import { ensureArray } from '@/lib/ensure-array';
import ProjectBoardView, { type BoardStatus, type BoardTask, type BoardProject } from './project-board';

// The API and the board use different status names, so translate both ways.
const toBoard: Record<TaskStatus, BoardStatus> = {
    not_done: 'not_started',
    doing: 'in_progress',
    done: 'completed',
};
const toApi: Record<BoardStatus, TaskStatus> = {
    not_started: 'not_done',
    in_progress: 'doing',
    completed: 'done',
};

export default function ProjectBoardPage() {
    const { id } = useParams<{ id: string }>();
    const projectId = id!;
    const qc = useQueryClient();

    const board = useGetProject(projectId); // returns { project, tasks, members }
    const overview = useGetOverview();
    const update = useUpdateTask();
    const [modal, setModal] = useState<{ task?: Task; status?: TaskStatus } | null>(null);

    const shellProps = {
        activeLabel: 'Projects',
        eyebrow: 'Project',
        title: 'Project board',
        extra: (overview.data ?? {}) as Extra,
    };

    if (board.isLoading) return <AppShell {...shellProps}><LoadingState /></AppShell>;
    if (board.isError || !board.data?.project) {
        return <AppShell {...shellProps}><ErrorState retry={() => board.refetch()} /></AppShell>;
    }

    const apiTasks = ensureArray<Task>(board.data.tasks);
    const members = ensureArray<Member>(board.data.members);
    // status and targetDate are not in the generated types yet
    const p = board.data.project as typeof board.data.project & { status?: string; targetDate?: string };

    const project: BoardProject = {
        id: p.id,
        name: p.name,
        description: p.description,
        status: p.status,
        dueDate: p.targetDate,
        members: members.filter(m => m.status === 'active').map(m => ({ name: m.name })),
    };

    const tasks: BoardTask[] = apiTasks.map(t => ({
        id: t.id,
        title: t.title,
        description: t.description,
        status: toBoard[t.status],
        assignee: t.assigneeName ? { name: t.assigneeName } : null,
        dueDate: (t as Task & { dueDate?: string | null }).dueDate,
        createdAt: t.createdAt,
    }));

    const refresh = () => {
        qc.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        qc.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetOverviewQueryKey() });
    };

    return (
        <AppShell {...shellProps}>
            <ProjectBoardView
                project={project}
                tasks={tasks}
                onAddTask={status => setModal({ status: status ? toApi[status] : undefined })}
                onOpenTask={task => setModal({ task: apiTasks.find(t => t.id === task.id) })}
                onStatusChange={(task, status) =>
                    update.mutate(
                        { projectId, taskId: String(task.id), data: { status: toApi[status] } },
                        { onSuccess: refresh, onError: () => window.alert('Could not move that task. Please try again.') },
                    )
                }
            />

            {modal && (
                <TaskModal
                    projectId={projectId}
                    task={modal.task}
                    initialStatus={modal.status}
                    members={members}
                    close={() => setModal(null)}
                    after={() => setModal(null)}
                />
            )}
        </AppShell>
    );
}