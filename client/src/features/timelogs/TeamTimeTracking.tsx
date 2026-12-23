import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Container, Title, Text, Card, Table, Badge, Group, ActionIcon, TextInput, Tabs, Anchor } from '@mantine/core';
import { Search, X } from 'lucide-react';
import { UserAvatar } from '../../components/common/UserAvatar';
import { useGetTeamTimeLogsQuery, useGetLoggedHoursSummaryQuery } from './timeLog.slice';
import { formatHours } from '../../utils/formatHours';
import { PaginatedTable, usePagination } from '../../components/common/PaginatedTable';

const ProjectTaskCell = ({ task }: { task: any }) => {
  const milestone = task && typeof task.milestone === 'object' ? task.milestone : null;
  const project = (milestone as any)?.project || (task as any)?.project;
  const projectId = project && typeof project === 'object' ? project._id : undefined;

  return (
    <Table.Td>
      {task?._id ? (
        <Anchor component={Link} to={`/tasks/${task._id}`} size="sm" fw={600} c="#2563eb" underline="hover" display="block">
          {task.title || 'Unknown Task'}
        </Anchor>
      ) : (
        <Text size="sm" fw={500}>Unknown Task</Text>
      )}
      {projectId ? (
        <Anchor component={Link} to={`/projects/${projectId}`} size="xs" c="dimmed" underline="hover" display="block">
          {project.name || 'Unknown Project'}
        </Anchor>
      ) : (
        <Text size="xs" c="dimmed">{project?.name || 'Unknown Project'}</Text>
      )}
    </Table.Td>
  );
};

export const TeamTimeTracking = () => {
  const [activeTab, setActiveTab] = useState<string | null>('running');
  const { page, limit, setPage, setLimit, resetPage } = usePagination();
  
  const { data: logsData, isLoading } = useGetTeamTimeLogsQuery(
    { limit: 1000, status: activeTab || undefined },
    { skip: activeTab === 'logged' }
  );
  // Per-person totals for today / this week / all time; refreshed every minute
  const { data: loggedData, isLoading: isLoggedLoading } = useGetLoggedHoursSummaryQuery(undefined, {
    skip: activeTab !== 'logged',
    pollingInterval: 60000,
  });
  const [searchQuery, setSearchQuery] = useState('');

  const logs = logsData?.data || [];
  const query = searchQuery.trim().toLowerCase();

  // The search box also filters the Logged Hours tab by name, role or department
  const loggedRows = (loggedData?.data || []).filter((r) =>
    !query || [r.name, r.role, r.department || ''].join(' ').toLowerCase().includes(query)
  );

  // Running logs have no durationSeconds yet, so their total is computed live from startTime.
  const hasRunningLogs = logs.some((log) => !log.endTime);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!hasRunningLogs) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [hasRunningLogs]);

  const getLoggedSeconds = (log: { startTime: string; endTime?: string; durationSeconds?: number }) => {
    if (log.endTime) return log.durationSeconds || 0;
    return Math.max(0, Math.floor((now - new Date(log.startTime).getTime()) / 1000));
  };

  const handleTabChange = (val: string | null) => {
    setActiveTab(val);
    resetPage();
  };

  const formatDuration = (seconds?: number, withSeconds = false) => {
    if (seconds === undefined || seconds === null) return withSeconds ? '0h 0m 0s' : '0h 0m';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return withSeconds ? `${h}h ${m}m ${s}s` : `${h}h ${m}m`;
  };

  const formatDateTime = (dateStr?: string | Date) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('en-GB', { 
      day: '2-digit', 
      month: 'short', 
      year: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit', 
      hour12: true 
    });
  };

  const filteredLogs = useMemo(() => {
    if (!query) return logs;
    return logs.filter((log) => {
      const user = typeof log.user === 'object' ? log.user : null;
      const task = typeof log.task === 'object' ? log.task : null;
      const milestone = task && typeof task.milestone === 'object' ? task.milestone : null;
      const project = (milestone as any)?.project || (task as any)?.project;

      // Column 1: TEAM MEMBER
      const col1_teamMember = `${user?.name || ''} ${user?.role || ''} ${user?.email || ''}`.toLowerCase();

      // Column 2: PROJECT / TASK
      const col2_projectTask = `${task?.title || ''} ${(task as any)?.name || ''} ${milestone?.title || ''} ${typeof project === 'object' ? project?.name || '' : ''}`.toLowerCase();

      // Column 3: START TIME
      const col3_startTime = formatDateTime(log.startTime).toLowerCase();

      // Column 4: END TIME
      const col4_endTime = log.endTime ? formatDateTime(log.endTime).toLowerCase() : 'active running';

      // Column 5: TOTAL LOGGED
      const loggedSeconds = getLoggedSeconds(log);
      const durationFormatted = formatDuration(loggedSeconds).toLowerCase();
      const col5_totalLogged = `${durationFormatted} ${loggedSeconds}`.toLowerCase();

      // Search match across all 5 columns
      return (
        col1_teamMember.includes(query) ||
        col2_projectTask.includes(query) ||
        col3_startTime.includes(query) ||
        col4_endTime.includes(query) ||
        col5_totalLogged.includes(query)
      );
    });
  }, [logs, query]);

  const paginatedLogs = useMemo(() => {
    return filteredLogs.slice((page - 1) * limit, page * limit);
  }, [filteredLogs, page, limit]);

  const localMeta = {
    page,
    limit,
    total: filteredLogs.length,
    totalPages: Math.ceil(filteredLogs.length / limit) || 1,
  };

  return (
    <Container size="xl" style={{ animation: 'fade-in 0.35s cubic-bezier(0.4, 0, 0.2, 1)' }}>
      <Group justify="space-between" align="center" mb="xl" style={{ marginBottom: '28px' }} wrap="wrap">
        <div>
          <Title
            order={2}
            style={{
              color: '#0f172a',
              fontSize: '1.625rem',
              fontWeight: 700,
              letterSpacing: '-0.025em',
              lineHeight: 1.25,
            }}
          >
            Time Tracking Overview
          </Title>
          <Text
            size="sm"
            mt={4}
            style={{ color: '#64748b', letterSpacing: '-0.01em' }}
          >
            Monitor active work and historical time logs across the team.
          </Text>
        </div>

        {/* Real-Time Search Bar */}
        <TextInput
          placeholder="Search member, task, project, time..."
          leftSection={<Search size={16} color="#0ea5e9" />}
          rightSection={
            searchQuery ? (
              <ActionIcon variant="subtle" size="sm" onClick={() => setSearchQuery('')} color="gray">
                <X size={14} />
              </ActionIcon>
            ) : null
          }
          radius="md"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          w={{ base: '100%', sm: 320 }}
          styles={{
            input: {
              backgroundColor: '#ffffff',
              border: '1px solid #0ea5e9',
              fontSize: '0.875rem',
              color: '#0f172a',
              fontWeight: 500,
              boxShadow: '0 2px 8px rgba(14, 165, 233, 0.12)',
            }
          }}
        />
      </Group>

      {/* Visual Search Indicator Banner when Query is Active */}
      {query !== '' && (
        <Card shadow="xs" p="sm" radius="md" mb="lg" style={{ backgroundColor: '#f0f9ff', borderColor: '#bae6fd' }} withBorder>
          <Group justify="space-between" align="center">
            <Group gap="xs">
              <Search size={16} color="#0284c7" />
              <Text size="xs" fw={600} style={{ color: '#0369a1' }}>
                Showing search results for &quot;{searchQuery}&quot; ({filteredLogs.length} matching logs found)
              </Text>
            </Group>
            <ActionIcon size="xs" variant="subtle" color="blue" onClick={() => setSearchQuery('')}>
              <X size={14} />
            </ActionIcon>
          </Group>
        </Card>
      )}

      <Tabs value={activeTab} onChange={handleTabChange} radius="md">
        <Tabs.List mb="md">
          <Tabs.Tab value="running" color="blue" style={{ fontWeight: 600, fontSize: '0.95rem' }}>
            Running
          </Tabs.Tab>
          <Tabs.Tab value="completed" color="gray" style={{ fontWeight: 600, fontSize: '0.95rem' }}>
            Not Running
          </Tabs.Tab>
          <Tabs.Tab value="logged" color="teal" style={{ fontWeight: 600, fontSize: '0.95rem' }}>
            Logged Hours
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="running">
          <PaginatedTable meta={localMeta} onPageChange={setPage} onLimitChange={setLimit} isLoading={isLoading}>
            <Card shadow="sm" p="0" radius="lg" withBorder>
              <Table verticalSpacing="sm">
              <Table.Thead bg="#f8fafc">
                <Table.Tr>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Team Member</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Project / Task</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Start Time</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>End Time</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Total Logged</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {paginatedLogs.map((log) => {
                  const user = typeof log.user === 'object' ? log.user : null;
                  const task = typeof log.task === 'object' ? log.task : null;

                  return (
                    <Table.Tr key={log._id}>
                      <Table.Td>
                        <Group gap="sm">
                          <UserAvatar name={user?.name} avatarUrl={user?.avatarUrl} size="sm" />
                          <Text size="sm" fw={500}>{user?.name || 'Unknown User'}</Text>
                        </Group>
                      </Table.Td>
                      <ProjectTaskCell task={task} />
                      <Table.Td>
                        <Text size="xs" fw={600} c="green">
                          {new Date(log.startTime).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Group gap="xs">
                          <Badge color="blue" variant="filled" className="pulsing-badge">Running</Badge>
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" fw={600} c="blue" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatDuration(getLoggedSeconds(log), true)}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
                {filteredLogs.length === 0 && !isLoading && (
                  <Table.Tr>
                    <Table.Td colSpan={5} style={{ textAlign: 'center', padding: '2rem' }}>
                      <Text c="dimmed">
                        {query ? `No active timers matching "${searchQuery}".` : 'No active timers right now.'}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                )}
              </Table.Tbody>
            </Table>
            </Card>
          </PaginatedTable>
        </Tabs.Panel>

        <Tabs.Panel value="completed">
          <PaginatedTable meta={localMeta} onPageChange={setPage} onLimitChange={setLimit} isLoading={isLoading}>
            <Card shadow="sm" p="0" radius="lg" withBorder>
              <Table verticalSpacing="sm">
              <Table.Thead bg="#f8fafc">
                <Table.Tr>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Team Member</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Project / Task</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Start Time</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>End Time</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Total Logged</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {paginatedLogs.map((log) => {
                  const user = typeof log.user === 'object' ? log.user : null;
                  const task = typeof log.task === 'object' ? log.task : null;

                  return (
                    <Table.Tr key={log._id}>
                      <Table.Td>
                        <Group gap="sm">
                          <UserAvatar name={user?.name} avatarUrl={user?.avatarUrl} size="sm" />
                          <Text size="sm" fw={500}>{user?.name || 'Unknown User'}</Text>
                        </Group>
                      </Table.Td>
                      <ProjectTaskCell task={task} />
                      <Table.Td>
                        <Text size="xs" fw={600} c="green">
                          {new Date(log.startTime).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" fw={600} c={log.endTime ? 'red' : 'blue'}>
                          {log.endTime
                            ? new Date(log.endTime).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
                            : '● Active'}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" fw={600}>{formatDuration(getLoggedSeconds(log))}</Text>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
                {filteredLogs.length === 0 && !isLoading && (
                  <Table.Tr>
                    <Table.Td colSpan={5} style={{ textAlign: 'center', padding: '2rem' }}>
                      <Text c="dimmed">
                        {query ? `No historical logs matching "${searchQuery}".` : 'No historical logs found.'}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                )}
              </Table.Tbody>
            </Table>
            </Card>
          </PaginatedTable>
        </Tabs.Panel>
        <Tabs.Panel value="logged">
          <Card shadow="sm" p="0" radius="lg" withBorder>
            <Table verticalSpacing="sm">
              <Table.Thead bg="#f8fafc">
                <Table.Tr>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Team Member</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Today</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>This Week</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>All Time</Table.Th>
                  <Table.Th style={{ fontSize: '0.75rem', fontWeight: 700 }}>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {loggedRows.map((row) => (
                  <Table.Tr key={row.userId}>
                    <Table.Td>
                      <Group gap="sm">
                        <UserAvatar name={row.name} avatarUrl={row.avatarUrl} size="sm" />
                        <div>
                          <Text size="sm" fw={500}>{row.name}</Text>
                          <Text size="xs" c="dimmed" tt="capitalize">{row.role.replace('_', ' ')}{row.department ? ` · ${row.department}` : ''}</Text>
                        </div>
                      </Group>
                    </Table.Td>
                    <Table.Td><Text size="sm" fw={700} c={row.todayHours > 0 ? 'teal.7' : 'dimmed'}>{formatHours(row.todayHours)}</Text></Table.Td>
                    <Table.Td><Text size="sm" fw={600}>{formatHours(row.weekHours)}</Text></Table.Td>
                    <Table.Td><Text size="sm" c="dimmed">{formatHours(row.totalHours)}</Text></Table.Td>
                    <Table.Td>
                      {row.isRunning ? (
                        <Badge color="blue" variant="filled" className="pulsing-badge">Running</Badge>
                      ) : (
                        <Badge color="gray" variant="light">Idle</Badge>
                      )}
                    </Table.Td>
                  </Table.Tr>
                ))}
                {loggedRows.length === 0 && !isLoggedLoading && (
                  <Table.Tr>
                    <Table.Td colSpan={5} style={{ textAlign: 'center', padding: '2rem' }}>
                      <Text c="dimmed">{query ? `No team members matching "${searchQuery}".` : 'No logged time yet.'}</Text>
                    </Table.Td>
                  </Table.Tr>
                )}
              </Table.Tbody>
            </Table>
          </Card>
          <Text size="xs" c="dimmed" mt="sm">
            Today and this week use the company timezone. Running timers are counted up to the last refresh.
          </Text>
        </Tabs.Panel>
      </Tabs>

      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.6; }
          100% { opacity: 1; }
        }
        .pulsing-badge {
          animation: pulse 1.5s infinite;
        }
      `}</style>
    </Container>
  );
};
