/** Label and color for every task status, shared by all task lists and pages. */
export const TASK_STATUS_DISPLAY: Record<string, { label: string; color: string }> = {
  unassigned: { label: 'New', color: 'gray' },
  assigned: { label: 'Assigned', color: 'blue' },
  in_progress: { label: 'In Progress', color: 'orange' },
  in_review: { label: 'In Review', color: 'grape' },
  rejected: { label: 'Rejected', color: 'red' },
  completed: { label: 'Completed', color: 'green' },
  on_hold: { label: 'On Hold', color: 'yellow' },
};

export const taskStatusDisplay = (status?: string) =>
  TASK_STATUS_DISPLAY[status || ''] || { label: (status || 'assigned').replace('_', ' '), color: 'gray' };

/** Priority rank: running timer -> in_progress -> in_review -> other open -> completed. */
export const getTaskPriority = (task: any, isRunningOverride?: boolean) => {
  if (isRunningOverride || task?.runningTimer) return 0;
  if (task?.status === 'in_progress') return 1;
  if (task?.status === 'in_review') return 2;
  if (task?.status === 'completed') return 4;
  return 3;
};

const getDateSortMs = (value?: string | Date | null) => {
  if (!value) return Number.MAX_SAFE_INTEGER;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms;
};

/** Sort active statuses (in_progress / in_review) on top, ordered by startDate ascending (unscheduled last). */
export const compareTasksByActiveAndDate = (a: any, b: any, runningTaskId?: string | null) => {
  const prioDiff =
    getTaskPriority(a, Boolean(runningTaskId && a?._id === runningTaskId)) -
    getTaskPriority(b, Boolean(runningTaskId && b?._id === runningTaskId));
  if (prioDiff !== 0) return prioDiff;

  const dateDiff = getDateSortMs(a?.startDate) - getDateSortMs(b?.startDate);
  if (dateDiff !== 0) return dateDiff;

  return getDateSortMs(b?.createdAt) - getDateSortMs(a?.createdAt);
};
