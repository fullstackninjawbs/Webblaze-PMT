import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../app/store';
import { useGetAllTasksQuery, TODO_STATUSES } from './task.slice';
import { useGetUsersQuery } from '../users/user.slice';
import { Container, Title, Text, Group, Select, Loader, Center, TextInput, Card, Badge, Table } from '@mantine/core';
import { Search, Activity } from 'lucide-react';
import { Role, DEPARTMENT_OPTIONS } from '../../types';
import { TaskTable, TaskSummaryLine, getTaskPriority } from './TaskTable';
import { PaginatedTable, usePagination } from '../../components/common/PaginatedTable';
import { UserAvatar } from '../../components/common/UserAvatar';

export const TeamTasks = () => {
  const { user: currentUser } = useSelector((state: RootState) => state.auth);
  const [selectedFilter, setSelectedFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  const { data: usersData, isLoading: isUsersLoading } = useGetUsersQuery({ limit: 1000 });
  
  const { page, limit, setPage, setLimit, resetPage } = usePagination();
  const isGlobalManager = currentUser?.role === Role.ADMIN || currentUser?.role === Role.PM;

  const filterParams = {
    status: TODO_STATUSES,
    search: searchQuery,
    department: isGlobalManager && selectedFilter ? selectedFilter : undefined,
    userId: !isGlobalManager && selectedFilter ? selectedFilter : undefined,
  };

  // Running timers and in-progress tasks pinned at the top regardless of pagination page.
  const { data: activeTasksData, isLoading: isActiveLoading } = useGetAllTasksQuery(
    { ...filterParams, limit: 1000, activeOnly: true },
    { pollingInterval: 30000 }
  );

  // Todo shows open work only: New, Assigned, In Progress, In Review, Rejected, On Hold.
  // Completed tasks are hidden. Polling keeps running timers and statuses current.
  const { data: tasksData, isLoading: isTasksLoading } = useGetAllTasksQuery(
    { ...filterParams, page, limit, activeFirst: true },
    { pollingInterval: 30000 }
  );

  const activeTasks = useMemo(
    () => [...(activeTasksData?.data || [])].sort((a: any, b: any) => getTaskPriority(a) - getTaskPriority(b)),
    [activeTasksData]
  );
  const runningCount = useMemo(() => activeTasks.filter((t: any) => !!t.runningTimer).length, [activeTasks]);
  const tasks = tasksData?.data || [];
  const meta = tasksData?.meta || { page: 1, limit: 20, total: 0, totalPages: 1 };

  const getNormalizedDepartment = (dept?: string): string => {
    if (!dept) return '';
    const d = dept.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    if (d.includes('full')) return 'fullstack';
    if (d.includes('shop')) return 'shopify';
    if (d.includes('word')) return 'wordpress';
    if (d.includes('seo')) return 'seo';
    if (d.includes('design') || d.includes('ui') || d.includes('ux')) return 'design';
    if (d.includes('sales')) return 'sales';
    if (d.includes('hr')) return 'hr';
    return d;
  };

  const teamMembers = useMemo(() => {
    if (isGlobalManager) {
      return (usersData?.data || []).filter((u: any) => u.role === Role.TEAM_LEAD || u.role === Role.TEAM_MEMBER);
    }
    const myDept = getNormalizedDepartment(currentUser?.department);
    return (usersData?.data || []).filter((u: any) => {
      if (u.role !== Role.TEAM_LEAD && u.role !== Role.TEAM_MEMBER) return false;
      const memberDept = getNormalizedDepartment(u.department);
      if (myDept) {
        return memberDept === myDept;
      }
      return false;
    });
  }, [usersData, isGlobalManager, currentUser]);

  const filterMemberOptions = useMemo(() => {
    return teamMembers.map((m: any) => ({ value: m._id, label: m.name }));
  }, [teamMembers]);

  const handleFilterChange = (val: string | null) => {
    setSelectedFilter(val);
    resetPage();
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.currentTarget.value);
    resetPage();
  };

  if (isTasksLoading || isActiveLoading || isUsersLoading) return <Center h={400}><Loader color="blue" /></Center>;

  return (
    <Container size="xl" style={{ animation: 'fade-in 0.35s cubic-bezier(0.4, 0, 0.2, 1)' }}>
      <Group justify="space-between" mb="xl" style={{ marginBottom: '28px' }}>
        <div>
          <Group align="center" gap="sm">
            <Title order={1} style={{ color: '#0f172a', fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.03em' }}>
              Team Todos
            </Title>
          </Group>
          <Text size="sm" mt={4} style={{ color: '#64748b' }}>
            Open tasks across your projects. Completed tasks are hidden.
          </Text>
        </div>
        <Group gap="sm">
          <Select
            placeholder={isGlobalManager ? 'Filter by Department' : 'Filter by Team Member'}
            data={isGlobalManager ? DEPARTMENT_OPTIONS : filterMemberOptions}
            value={selectedFilter}
            onChange={handleFilterChange}
            clearable
            searchable={!isGlobalManager}
            style={{ width: 200 }}
            radius="md"
          />
          <TextInput
            placeholder="Search tasks..."
            leftSection={<Search size={16} color="#94a3b8" />}
            value={searchQuery}
            onChange={handleSearchChange}
            style={{ width: 240 }}
            radius="md"
          />
        </Group>
      </Group>

      {/* Pinned Running & In Progress section */}
      <Card
        shadow="xs"
        p={0}
        radius="xl"
        withBorder
        mb="lg"
        style={{ borderColor: '#bfdbfe', backgroundColor: '#ffffff', overflow: 'hidden' }}
      >
        <Group
          justify="space-between"
          px="lg"
          py="sm"
          style={{ backgroundColor: '#eff6ff', borderBottom: '1px solid #dbeafe' }}
        >
          <Group gap="xs">
            <Activity size={16} color="#2563eb" />
            <Text size="sm" fw={700} style={{ color: '#0f172a' }}>
              Running &amp; In Progress
            </Text>
          </Group>
          <Group gap="xs">
            {runningCount > 0 && (
              <Badge color="blue" variant="filled" size="sm">
                {runningCount} Running
              </Badge>
            )}
            <Badge color="orange" variant="light" size="sm">
              {activeTasks.length} In Progress
            </Badge>
          </Group>
        </Group>

        {activeTasks.length > 0 ? (
          <Table.ScrollContainer minWidth={800}>
            <Table verticalSpacing="sm" borderColor="#e2e8f0">
              <Table.Tbody>
                {activeTasks.map((task: any) => {
                  const assignee = typeof task.assignedTo === 'object' ? task.assignedTo : null;
                  return (
                    <Table.Tr
                      key={task._id}
                      style={{ backgroundColor: task.runningTimer ? '#f0f9ff' : undefined }}
                    >
                      <Table.Td style={{ width: '25%' }}>
                        <Group gap="sm" wrap="nowrap">
                          <UserAvatar
                            name={assignee?.name || 'Unassigned'}
                            avatarUrl={assignee?.avatarUrl}
                            size="sm"
                          />
                          <div>
                            <Text size="sm" fw={600} style={{ color: '#0f172a' }}>
                              {assignee?.name || 'Unassigned'}
                            </Text>
                            {assignee?.department && (
                              <Text size="xs" c="dimmed" tt="uppercase" fw={500}>
                                {assignee.department}
                              </Text>
                            )}
                          </div>
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Group gap="sm" wrap="nowrap" align="center">
                          <TaskSummaryLine task={task} />
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        ) : (
          <Text size="sm" c="dimmed" ta="center" py="md">
            No tasks currently running or in progress.
          </Text>
        )}
      </Card>

      <PaginatedTable meta={meta} onPageChange={setPage} onLimitChange={setLimit} isLoading={isTasksLoading}>
        <TaskTable tasks={tasks} />
      </PaginatedTable>
    </Container>
  );
};
