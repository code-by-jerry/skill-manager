import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { TaskComposer } from '../components/projects/TaskComposer'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { adminsApi, type WorkspaceAdmin } from '../data/admins/repository'
import { projectsApi, isPermissionDeniedError } from '../data/projects/repository'
import type {
  InboxState,
  Organization,
  OrganizationDraft,
  OrganizationMember,
  Project,
  ProjectDraft,
  ProjectTask,
  RunningTimerState,
  TaskActivity,
  TeamMember,
} from '../data/projects/types'
import {
  allowedFullUserEmails,
  isFullUserEmail,
  isSuperAdminEmail,
  SUPER_ADMIN_EMAIL,
} from '../lib/auth/allowlist'
import { formatDuration } from '../lib/format'
import { deriveInboxItems, MAX_DISMISSED_INBOX_IDS } from '../lib/projects/reports-utils'
import {
  deriveRoleArrays,
  generateProjectKey,
  isOwnedProject,
  normalizeEmail,
} from '../lib/projects/shared'
import {
  buildProjectUpdateActivity,
  buildTaskUpdateActivities,
  buildTeamChangeActivity,
  normalizeTags,
} from '../lib/projects/task-utils'
import { computeTimerElapsed } from '../lib/projects/time-utils'
import { useAuth } from './auth-context'
import { useClock } from './clock-context'
import { useOptionalMoney } from './money-context'
import type {
  KnownDirectoryUser,
  ProjectsContextValue,
  ProjectsStatus,
  TaskComposerState,
} from './projects-context'
import { ProjectsContext } from './projects-context'
import { useOptionalStudy } from './study-context'
import { useToast } from './toast-context'

const closedComposer: TaskComposerState = {
  open: false,
  taskId: null,
  projectId: null,
  status: 'todo',
  assigneeEmail: null,
  milestoneId: null,
  title: null,
}

export function ProjectsProvider({ children }: { children: ReactNode }) {
  const { user, isFullUser, isSuperAdmin } = useAuth()
  const { today } = useClock()
  const money = useOptionalMoney()
  const entries = useMemo(() => money?.entries ?? [], [money?.entries])
  const study = useOptionalStudy()
  const milestones = useMemo(() => study?.milestones ?? [], [study?.milestones])
  const toggleMilestone = study?.toggleMilestone
  const { pathname } = useLocation()
  const { notify } = useToast()

  const [projects, setProjects] = useState<Project[]>([])
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [selectedOrgId, setSelectedOrgId] = useState<string>('all')
  const [meMode, setMeMode] = useState(false)
  const [workspaceAdmins, setWorkspaceAdmins] = useState<WorkspaceAdmin[]>([])
  const [approvedEmails, setApprovedEmails] = useState<string[]>([])
  const [pendingCreateIds, setPendingCreateIds] = useState<string[]>([])
  const [tasksByProject, setTasksByProject] = useState<Record<string, ProjectTask[]>>({})
  const [loadedProjectsMap, setLoadedProjectsMap] = useState<Record<string, boolean>>({})
  const [taskErrorProjects, setTaskErrorProjects] = useState<Record<string, boolean>>({})
  const [projectsStatus, setProjectsStatus] = useState<ProjectsStatus>('loading')
  const [retryKey, setRetryKey] = useState(0)
  const [runningTimer, setRunningTimer] = useState<RunningTimerState | null>(null)
  const [timerBusy, setTimerBusy] = useState(false)
  const [inboxState, setInboxState] = useState<InboxState>({ lastSeenAt: '', dismissed: [] })
  const [activitySince, setActivitySince] = useState<string | null>(null)
  const [recentActivitiesByProject, setRecentActivitiesByProject] = useState<
    Record<string, TaskActivity[]>
  >({})
  const [switchTimerPrompt, setSwitchTimerPrompt] = useState<ProjectTask | null>(null)
  const [overTwelveHoursPrompt, setOverTwelveHoursPrompt] = useState<{
    timer: RunningTimerState
    rawMinutes: number
    clampedMinutes: number
    wasCappedTo24h: boolean
    nextTaskAfterStop?: ProjectTask
  } | null>(null)
  const [composer, setComposer] = useState<TaskComposerState>(closedComposer)
  const [milestonePrompt, setMilestonePrompt] = useState<{
    milestoneId: string
    taskTitle: string
  } | null>(null)

  const uid = user?.uid ?? null
  const userEmail = user?.email ? normalizeEmail(user.email) : ''
  const userName = user?.displayName?.trim() || ''

  useEffect(() => {
    if (!uid) return

    const unsubscribeProjects = projectsApi.projects.subscribe(
      (loaded) => {
        setProjects(loaded)
        setProjectsStatus('ready')
      },
      () => {
        setProjectsStatus('error')
      },
      isSuperAdmin,
    )

    return () => {
      unsubscribeProjects()
    }
  }, [uid, isSuperAdmin, retryKey])

  useEffect(() => {
    if (!uid) return
    const unsubscribeOrgs = projectsApi.organizations.subscribe(
      isSuperAdmin,
      (loaded) => setOrganizations(loaded),
      () => {},
    )
    if (!isFullUser) {
      return () => unsubscribeOrgs()
    }
    const unsubscribeAdmins = adminsApi.subscribe(
      (loaded) => setWorkspaceAdmins(loaded),
      () => {},
    )
    const unsubscribeApproved = projectsApi.approvedUsers.subscribe(
      (loaded) => setApprovedEmails(loaded),
      () => {},
    )
    return () => {
      unsubscribeOrgs()
      unsubscribeAdmins()
      unsubscribeApproved()
    }
  }, [uid, isFullUser, isSuperAdmin, retryKey])

  useEffect(() => {
    if (!uid) return
    const unsubscribeTimer = projectsApi.timer.subscribe(
      (loaded) => setRunningTimer(loaded),
      () => {},
    )
    const unsubscribeInbox = projectsApi.inbox.subscribe(
      (loaded) => {
        setInboxState(loaded)
        setActivitySince((current) => (current === null ? loaded.lastSeenAt : current))
      },
      () => {},
    )
    return () => {
      unsubscribeTimer()
      unsubscribeInbox()
    }
  }, [uid, retryKey])

  const pendingCreateSet = useMemo(() => new Set(pendingCreateIds), [pendingCreateIds])
  const projectIdsKey = useMemo(
    () =>
      projects
        .filter((project) => !pendingCreateSet.has(project.id))
        .map((project) => project.id)
        .join(','),
    [projects, pendingCreateSet],
  )

  useEffect(() => {
    if (!uid || projectsStatus !== 'ready' || !projectIdsKey || activitySince === null) return

    const ids = projectIdsKey.split(',').filter(Boolean)
    const unsubscribers = ids.map((projectId) =>
      projectsApi.activity.subscribeRecentForProject(
        projectId,
        activitySince,
        (loaded) => {
          setRecentActivitiesByProject((current) => ({ ...current, [projectId]: loaded }))
        },
        () => {},
      ),
    )

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [uid, projectsStatus, projectIdsKey, activitySince, retryKey])

  useEffect(() => {
    if (!uid || projectsStatus !== 'ready' || !projectIdsKey) return

    const ids = projectIdsKey.split(',').filter(Boolean)
    const unsubscribers = ids.map((projectId) =>
      projectsApi.tasks.subscribeForProject(
        projectId,
        (loaded) => {
          setTasksByProject((current) => ({ ...current, [projectId]: loaded }))
          setLoadedProjectsMap((current) => ({ ...current, [projectId]: true }))
          setTaskErrorProjects((current) =>
            current[projectId] ? { ...current, [projectId]: false } : current,
          )
        },
        (error) => {
          const code = (error as { code?: string }).code ?? ''
          if (code === 'permission-denied') {
            notify('You no longer have access to one of the shared projects.', 'error')
            setProjects((current) => current.filter((p) => p.id !== projectId))
          } else {
            setTaskErrorProjects((current) => ({ ...current, [projectId]: true }))
          }
          setLoadedProjectsMap((current) => ({ ...current, [projectId]: true }))
        },
      ),
    )

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [uid, projectsStatus, projectIdsKey, retryKey, notify])

  const tasks = useMemo(
    () => projects.flatMap((project) => tasksByProject[project.id] ?? []),
    [projects, tasksByProject],
  )

  const anyTasksError = projects.some((project) => taskErrorProjects[project.id])
  const allTasksLoaded =
    projectsStatus === 'ready' &&
    projects.every((project) => Boolean(loadedProjectsMap[project.id]))

  const status: ProjectsStatus =
    projectsStatus === 'error' || anyTasksError
      ? 'error'
      : projectsStatus === 'loading' || !allTasksLoaded
        ? 'loading'
        : 'ready'

  const reload = useCallback(() => {
    setProjectsStatus('loading')
    setLoadedProjectsMap({})
    setTaskErrorProjects({})
    setRetryKey((current) => current + 1)
  }, [])

  const openComposer = useCallback<ProjectsContextValue['openComposer']>((options) => {
    setComposer({
      open: true,
      taskId: options?.taskId ?? null,
      projectId: options?.projectId ?? null,
      status: options?.status ?? 'todo',
      assigneeEmail: options?.assigneeEmail ?? null,
      milestoneId: options?.milestoneId ?? null,
      title: options?.title ?? null,
    })
  }, [])

  const closeComposer = useCallback(() => {
    setComposer((current) => ({ ...current, open: false }))
  }, [])

  /** Section 6 privacy: only prompt on the owner's own project + own milestone. */
  const promptForMilestone = useCallback(
    (projectId: string, milestoneId: string | undefined, taskTitle: string) => {
      if (!milestoneId) return
      const project = projects.find((entry) => entry.id === projectId)
      if (!isOwnedProject(project, uid)) return
      const milestone = milestones.find((entry) => entry.id === milestoneId)
      if (milestone && !milestone.done) {
        setMilestonePrompt({ milestoneId, taskTitle })
      }
    },
    [projects, uid, milestones],
  )

  const saveTask = useCallback<ProjectsContextValue['saveTask']>(
    async (draft, taskId) => {
      const title = draft.title.trim()
      if (!title) return false

      const nowIso = new Date().toISOString()

      if (taskId) {
        const previous = tasks.find((entry) => entry.id === taskId)
        if (!previous) return false
        const project = projects.find((entry) => entry.id === previous.projectId)

        const milestoneId = draft.milestoneId.trim() || undefined
        const nextAssignee =
          draft.assigneeEmail !== undefined
            ? draft.assigneeEmail
              ? normalizeEmail(draft.assigneeEmail)
              : null
            : previous.assigneeEmail
        const updated: ProjectTask = {
          ...previous,
          projectId: previous.projectId,
          title,
          notes: draft.notes.trim() || undefined,
          status: draft.status,
          priority: draft.priority,
          dueDate: draft.dueDate,
          estimateMinutes: draft.estimateMinutes,
          tags: normalizeTags(draft.tags ?? previous.tags),
          subtasks: draft.subtasks,
          assigneeEmail: nextAssignee,
          reportingToEmail:
            draft.reportingToEmail !== undefined
              ? draft.reportingToEmail
                ? normalizeEmail(draft.reportingToEmail)
                : null
              : (previous.reportingToEmail ?? null),
          department: draft.department ?? previous.department,
          taskType: draft.taskType ?? previous.taskType,
          closingStatus:
            draft.status === 'done'
              ? (draft.closingStatus ?? previous.closingStatus ?? 'completed')
              : undefined,
          closingNote:
            draft.status === 'done'
              ? (draft.closingNote?.trim() || previous.closingNote)
              : undefined,
          deliverables:
            draft.deliverables !== undefined ? draft.deliverables : previous.deliverables,
          milestoneId,
          updatedAt: nowIso,
          completedAt: draft.status === 'done' ? (previous.completedAt ?? nowIso) : null,
        }

        const activities = buildTaskUpdateActivities(previous, updated, project?.team)

        setTasksByProject((current) => ({
          ...current,
          [previous.projectId]: (current[previous.projectId] ?? []).map((task) =>
            task.id === taskId ? updated : task,
          ),
        }))

        void projectsApi.tasks.update(updated, activities).catch((error) => {
          setTasksByProject((current) => ({
            ...current,
            [previous.projectId]: (current[previous.projectId] ?? []).map((task) =>
              task.id === taskId ? previous : task,
            ),
          }))
          notify(
            isPermissionDeniedError(error)
              ? 'You no longer have access to this project.'
              : 'Could not update task. Changes reverted.',
            'error',
          )
        })

        if (draft.status === 'done' && previous.status !== 'done') {
          promptForMilestone(updated.projectId, milestoneId, title)
        }
        return true
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        notify('Creating a task needs an internet connection.', 'error')
        return false
      }

      try {
        const created = await projectsApi.tasks.create(draft)
        setTasksByProject((current) => {
          const existing = current[created.projectId] ?? []
          if (existing.some((task) => task.id === created.id)) return current
          return { ...current, [created.projectId]: [created, ...existing] }
        })
        if (created.status === 'done') {
          promptForMilestone(created.projectId, created.milestoneId, created.title)
        }
        return true
      } catch {
        notify('Could not create task. Check your connection and try again.', 'error')
        return false
      }
    },
    [tasks, projects, promptForMilestone, notify],
  )

  const moveTask = useCallback<ProjectsContextValue['moveTask']>(
    (taskId, next, closing) => {
      const previous = tasks.find((entry) => entry.id === taskId)
      if (!previous || previous.status === next) return
      const project = projects.find((entry) => entry.id === previous.projectId)

      const nowIso = new Date().toISOString()
      const updated: ProjectTask = {
        ...previous,
        status: next,
        ...(next === 'done' && closing
          ? {
              closingStatus: closing.closingStatus,
              closingNote: closing.closingNote.trim(),
              deliverables:
                closing.deliverables && closing.deliverables.length > 0
                  ? closing.deliverables
                  : previous.deliverables,
            }
          : next !== 'done'
            ? { closingStatus: undefined, closingNote: undefined }
            : {}),
        updatedAt: nowIso,
        completedAt: next === 'done' ? (previous.completedAt ?? nowIso) : null,
      }
      const activities = buildTaskUpdateActivities(previous, updated, project?.team)
      if (next === 'done' && closing?.closingNote.trim()) {
        const deliverablesSuffix =
          closing.deliverables && closing.deliverables.length > 0
            ? ` · ${closing.deliverables.length} file/link(s)`
            : ''
        activities.push({
          taskId: previous.id,
          type: 'comment',
          summary: `Closed (${closing.closingStatus}): ${closing.closingNote.trim()}${deliverablesSuffix}`,
          mentions: [],
        })
      }

      setTasksByProject((current) => ({
        ...current,
        [previous.projectId]: (current[previous.projectId] ?? []).map((entry) =>
          entry.id === taskId ? updated : entry,
        ),
      }))

      void projectsApi.tasks.update(updated, activities).catch(() => {
        setTasksByProject((current) => ({
          ...current,
          [previous.projectId]: (current[previous.projectId] ?? []).map((entry) =>
            entry.id === taskId ? previous : entry,
          ),
        }))
        notify('Could not move task. Changes reverted.', 'error')
      })

      if (next === 'done') {
        promptForMilestone(previous.projectId, previous.milestoneId, previous.title)
      }
    },
    [tasks, projects, promptForMilestone, notify],
  )

  const deleteTask = useCallback(
    (taskId: string) => {
      const previous = tasks.find((task) => task.id === taskId)
      if (!previous) return

      setTasksByProject((current) => ({
        ...current,
        [previous.projectId]: (current[previous.projectId] ?? []).filter(
          (task) => task.id !== taskId,
        ),
      }))

      void projectsApi.tasks.remove(previous.projectId, taskId).catch((error) => {
        setTasksByProject((current) => {
          const list = current[previous.projectId] ?? []
          return list.some((task) => task.id === taskId)
            ? current
            : { ...current, [previous.projectId]: [previous, ...list] }
        })
        notify(
          isPermissionDeniedError(error)
            ? 'Only managers or the task creator can delete this task.'
            : 'Could not delete task. Changes reverted.',
          'error',
        )
      })
    },
    [tasks, notify],
  )

  const toggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      const previous = tasks.find((task) => task.id === taskId)
      if (!previous) return
      const project = projects.find((entry) => entry.id === previous.projectId)

      const updated: ProjectTask = {
        ...previous,
        updatedAt: new Date().toISOString(),
        subtasks: previous.subtasks.map((subtask) =>
          subtask.id === subtaskId ? { ...subtask, done: !subtask.done } : subtask,
        ),
      }
      const activities = buildTaskUpdateActivities(previous, updated, project?.team)

      setTasksByProject((current) => ({
        ...current,
        [previous.projectId]: (current[previous.projectId] ?? []).map((task) =>
          task.id === taskId ? updated : task,
        ),
      }))

      void projectsApi.tasks.update(updated, activities).catch(() => {
        setTasksByProject((current) => ({
          ...current,
          [previous.projectId]: (current[previous.projectId] ?? []).map((task) =>
            task.id === taskId ? previous : task,
          ),
        }))
        notify('Could not update subtask. Changes reverted.', 'error')
      })
    },
    [tasks, projects, notify],
  )

  const addProject = useCallback(
    (draft: ProjectDraft) => {
      const name = draft.name.trim()
      if (!name || !uid || !userEmail) return

      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || `project-${Date.now().toString(36)}`
      const takenIds = new Set(projects.map((project) => project.id))
      let id = slug
      let suffix = 2
      while (takenIds.has(id)) {
        id = `${slug}-${suffix}`
        suffix += 1
      }

      const takenKeys = projects
        .filter((project) => project.ownerUid === uid)
        .map((project) => project.key)
      const key = draft.key?.trim().toUpperCase() || generateProjectKey(name, takenKeys)
      const { team, managers, participants } = deriveRoleArrays([], userEmail, userName)
      const colors: Project['color'][] = ['accent', 'info', 'success', 'warning']
      const nowIso = new Date().toISOString()

      const created: Project = {
        id,
        name,
        description: draft.description.trim() || 'No description yet.',
        status: draft.status ?? 'active',
        color: draft.color ?? colors[projects.length % colors.length],
        dueDate: draft.dueDate,
        archived: false,
        ...(draft.organizationId?.trim() ? { organizationId: draft.organizationId.trim() } : {}),
        key,
        nextTaskNumber: 1,
        ownerUid: uid,
        ownerEmail: userEmail,
        team,
        managers,
        participants,
        createdAt: nowIso,
        updatedAt: nowIso,
      }

      setPendingCreateIds((current) => [...current, created.id])
      setProjects((current) => [...current, created])
      setLoadedProjectsMap((current) => ({ ...current, [created.id]: true }))

      void projectsApi.projects
        .add(created)
        .then(() => {
          setPendingCreateIds((current) => current.filter((item) => item !== created.id))
        })
        .catch(() => {
          setPendingCreateIds((current) => current.filter((item) => item !== created.id))
          setProjects((current) => current.filter((project) => project.id !== created.id))
          notify('Could not create project. Changes reverted.', 'error')
        })
    },
    [projects, uid, userEmail, userName, notify],
  )

  const updateProject = useCallback<ProjectsContextValue['updateProject']>(
    (projectId, draft) => {
      const previous = projects.find((project) => project.id === projectId)
      if (!previous) return

      const name = draft.name.trim()
      if (!name) return

      const updated: Project = {
        ...previous,
        name,
        description: draft.description.trim() || 'No description yet.',
        color: draft.color ?? previous.color,
        status: draft.status ?? previous.status,
        dueDate: draft.dueDate,
        organizationId:
          draft.organizationId !== undefined
            ? draft.organizationId.trim() || undefined
            : previous.organizationId,
        updatedAt: new Date().toISOString(),
      }

      const activity = buildProjectUpdateActivity(previous, updated)

      setProjects((current) =>
        current.map((project) => (project.id === projectId ? updated : project)),
      )

      void projectsApi.projects.update(updated, activity).catch((error) => {
        setProjects((current) =>
          current.map((project) => (project.id === projectId ? previous : project)),
        )
        notify(
          isPermissionDeniedError(error)
            ? 'Only project managers can edit this project.'
            : 'Could not update project. Changes reverted.',
          'error',
        )
      })
    },
    [projects, notify],
  )

  const updateProjectTeam = useCallback<ProjectsContextValue['updateProjectTeam']>(
    async (projectId, nextTeam: TeamMember[]) => {
      const previous = projects.find((project) => project.id === projectId)
      if (!previous) return false

      const { team, managers, participants } = deriveRoleArrays(
        nextTeam,
        previous.ownerEmail,
      )
      const updated: Project = {
        ...previous,
        team,
        managers,
        participants,
        updatedAt: new Date().toISOString(),
      }

      const previousParticipants = new Set(previous.participants)
      const nonFullToApprove = participants.filter(
        (email) => !previousParticipants.has(email) && !isFullUserEmail(email),
      )
      const teamActivity = buildTeamChangeActivity(previous.team, team)

      setProjects((current) =>
        current.map((project) => (project.id === projectId ? updated : project)),
      )

      try {
        await projectsApi.projects.updateTeam(updated, nonFullToApprove, teamActivity)
        return true
      } catch (error) {
        setProjects((current) =>
          current.map((project) => (project.id === projectId ? previous : project)),
        )
        notify(
          isPermissionDeniedError(error)
            ? 'You do not have permission to make that team change.'
            : 'Could not update team. Changes reverted.',
          'error',
        )
        return false
      }
    },
    [projects, notify],
  )

  const setProjectArchived = useCallback(
    (projectId: string, archived: boolean) => {
      const previous = projects.find((project) => project.id === projectId)
      if (!previous || Boolean(previous.archived) === archived) return

      const updated: Project = {
        ...previous,
        archived,
        updatedAt: new Date().toISOString(),
      }
      const activity = buildProjectUpdateActivity(previous, updated)
      setProjects((current) =>
        current.map((project) => (project.id === projectId ? updated : project)),
      )

      void projectsApi.projects.update(updated, activity).catch(() => {
        setProjects((current) =>
          current.map((project) => (project.id === projectId ? previous : project)),
        )
        notify(
          archived
            ? 'Could not archive project. Changes reverted.'
            : 'Could not restore project. Changes reverted.',
          'error',
        )
      })
    },
    [projects, notify],
  )

  const archiveProject = useCallback(
    (projectId: string) => setProjectArchived(projectId, true),
    [setProjectArchived],
  )

  const restoreProject = useCallback(
    (projectId: string) => setProjectArchived(projectId, false),
    [setProjectArchived],
  )

  const deleteProject = useCallback(
    (projectId: string) => {
      const previousProject = projects.find((project) => project.id === projectId)
      if (!previousProject) return
      const previousTasks = tasksByProject[projectId] ?? []

      setProjects((current) => current.filter((project) => project.id !== projectId))
      setTasksByProject((current) => {
        const next = { ...current }
        delete next[projectId]
        return next
      })

      void projectsApi.projects.remove(projectId).catch(() => {
        setProjects((current) =>
          current.some((project) => project.id === projectId) ? current : [...current, previousProject],
        )
        setTasksByProject((current) => ({
          ...current,
          [projectId]: previousTasks,
        }))
        notify('Could not delete project. Changes reverted.', 'error')
      })
    },
    [projects, tasksByProject, notify],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!pathname.startsWith('/projects')) return
      if (event.key.toLowerCase() !== 'n') return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return
      }

      event.preventDefault()
      openComposer()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openComposer, pathname])

  const beginTimerForTask = useCallback(
    async (task: ProjectTask) => {
      const nextTimer: RunningTimerState = {
        projectId: task.projectId,
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        startedAt: new Date().toISOString(),
      }
      setTimerBusy(true)
      try {
        await projectsApi.timer.start(nextTimer)
        notify(`Timer started on ${task.code || task.title}.`)
      } catch (error) {
        notify(
          isPermissionDeniedError(error)
            ? 'You do not have permission to log time on this project.'
            : 'Could not start timer.',
          'error',
        )
      } finally {
        setTimerBusy(false)
      }
    },
    [notify],
  )

  const commitStopTimer = useCallback(
    async (timer: RunningTimerState, minutes: number, nextTask?: ProjectTask) => {
      setTimerBusy(true)
      try {
        await projectsApi.timer.stopAndSave(timer, today, minutes)
        notify(`Logged ${formatDuration(minutes)} on ${timer.taskCode || timer.taskTitle}.`)
        if (nextTask) {
          await beginTimerForTask(nextTask)
        }
      } catch (error) {
        notify(
          isPermissionDeniedError(error)
            ? 'You no longer have permission to log time on this project.'
            : 'Could not save timer entry.',
          'error',
        )
      } finally {
        setTimerBusy(false)
      }
    },
    [today, notify, beginTimerForTask],
  )

  const stopActiveTimer = useCallback(async () => {
    if (!runningTimer || timerBusy) return
    const elapsed = computeTimerElapsed(runningTimer.startedAt, Date.now())
    if (elapsed.exceedsTwelveHours) {
      setOverTwelveHoursPrompt({
        timer: runningTimer,
        rawMinutes: elapsed.rawMinutes,
        clampedMinutes: elapsed.clampedMinutes,
        wasCappedTo24h: elapsed.wasCappedTo24h,
      })
      return
    }
    await commitStopTimer(runningTimer, elapsed.clampedMinutes)
  }, [runningTimer, timerBusy, commitStopTimer])

  const startTaskTimer = useCallback(
    async (task: ProjectTask) => {
      if (timerBusy) return
      if (runningTimer) {
        if (runningTimer.taskId === task.id) {
          await stopActiveTimer()
          return
        }
        setSwitchTimerPrompt(task)
        return
      }
      await beginTimerForTask(task)
    },
    [timerBusy, runningTimer, stopActiveTimer, beginTimerForTask],
  )

  const discardActiveTimer = useCallback(async () => {
    if (!runningTimer || timerBusy) return
    setTimerBusy(true)
    try {
      await projectsApi.timer.discard()
      notify('Timer discarded.')
    } catch {
      notify('Could not discard timer.', 'error')
    } finally {
      setTimerBusy(false)
    }
  }, [runningTimer, timerBusy, notify])

  const recentActivities = useMemo(
    () => projects.flatMap((project) => recentActivitiesByProject[project.id] ?? []),
    [projects, recentActivitiesByProject],
  )

  const inboxItems = useMemo(
    () =>
      deriveInboxItems({
        projects,
        tasks,
        activities: recentActivities,
        myEmail: userEmail,
        today,
        inboxState,
      }),
    [projects, tasks, recentActivities, userEmail, today, inboxState],
  )

  const inboxUnreadCount = useMemo(
    () => inboxItems.filter((item) => item.unread).length,
    [inboxItems],
  )

  const dismissInboxItem = useCallback(
    (itemId: string) => {
      if (inboxState.dismissed.includes(itemId)) return
      const previous = inboxState
      const next: InboxState = {
        ...inboxState,
        dismissed: [...inboxState.dismissed, itemId].slice(-MAX_DISMISSED_INBOX_IDS),
      }
      setInboxState(next)
      void projectsApi.inbox.save(next).catch(() => {
        setInboxState(previous)
        notify('Could not dismiss notification.', 'error')
      })
    },
    [inboxState, notify],
  )

  const markAllInboxRead = useCallback(() => {
    const previous = inboxState
    const next: InboxState = {
      ...inboxState,
      lastSeenAt: new Date().toISOString(),
    }
    setInboxState(next)
    void projectsApi.inbox.save(next).catch(() => {
      setInboxState(previous)
      notify('Could not mark inbox as read.', 'error')
    })
  }, [inboxState, notify])

  const addOrganization = useCallback<ProjectsContextValue['addOrganization']>(
    async (draft: OrganizationDraft) => {
      const name = draft.name.trim()
      if (!name || !userEmail) return null

      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || `org-${Date.now().toString(36)}`
      const taken = new Set(organizations.map((o) => o.id))
      let id = slug
      let suffix = 2
      while (taken.has(id)) {
        id = `${slug}-${suffix}`
        suffix += 1
      }

      const nowIso = new Date().toISOString()
      const adminSet = new Set<string>([userEmail])
      if (isSuperAdmin && draft.adminEmails) {
        for (const e of draft.adminEmails) {
          const normalized = normalizeEmail(e)
          if (normalized) adminSet.add(normalized)
        }
      }
      const adminEmails = [...adminSet]
      const members: OrganizationMember[] = adminEmails.map((email) => ({
        email,
        ...(email === userEmail && userName ? { name: userName } : {}),
        defaultCapacityHours: 40,
      }))
      const created: Organization = {
        id,
        name,
        ...(draft.description?.trim() ? { description: draft.description.trim() } : {}),
        ownerEmail: userEmail,
        adminEmails,
        members,
        memberEmails: adminEmails,
        createdAt: nowIso,
        updatedAt: nowIso,
      }

      setOrganizations((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)))
      try {
        await projectsApi.organizations.save(created)
        return created
      } catch {
        setOrganizations((current) => current.filter((o) => o.id !== created.id))
        notify('Could not create organization.', 'error')
        return null
      }
    },
    [organizations, userEmail, userName, isSuperAdmin, notify],
  )

  const updateOrganization = useCallback<ProjectsContextValue['updateOrganization']>(
    async (orgId: string, draft: OrganizationDraft) => {
      const previous = organizations.find((o) => o.id === orgId)
      const name = draft.name.trim()
      if (!previous || !name) return false

      const updated: Organization = {
        ...previous,
        name,
        description: draft.description?.trim() || undefined,
        updatedAt: new Date().toISOString(),
      }
      setOrganizations((current) =>
        current.map((o) => (o.id === orgId ? updated : o)).sort((a, b) => a.name.localeCompare(b.name)),
      )
      try {
        await projectsApi.organizations.save(updated)
        return true
      } catch {
        setOrganizations((current) => current.map((o) => (o.id === orgId ? previous : o)))
        notify('Could not update organization.', 'error')
        return false
      }
    },
    [organizations, notify],
  )

  const updateOrganizationMembers = useCallback<ProjectsContextValue['updateOrganizationMembers']>(
    async (orgId: string, members: OrganizationMember[]) => {
      const previous = organizations.find((o) => o.id === orgId)
      if (!previous) return false

      const byEmail = new Map<string, OrganizationMember>()
      for (const m of members) {
        const email = normalizeEmail(m.email)
        if (!email) continue
        byEmail.set(email, {
          email,
          ...(m.name?.trim() ? { name: m.name.trim() } : {}),
          defaultCapacityHours:
            Number.isFinite(m.defaultCapacityHours) && m.defaultCapacityHours > 0
              ? Math.min(100, Math.round(m.defaultCapacityHours))
              : 40,
        })
      }
      const nextMembers = [...byEmail.values()]
      const memberEmails = nextMembers.map((m) => m.email)
      const updated: Organization = {
        ...previous,
        members: nextMembers,
        memberEmails,
        updatedAt: new Date().toISOString(),
      }

      const prevSet = new Set(previous.memberEmails)
      const addedNonFull = memberEmails.filter((e) => !prevSet.has(e) && !isFullUserEmail(e))

      setOrganizations((current) => current.map((o) => (o.id === orgId ? updated : o)))
      try {
        await projectsApi.organizations.save(updated, addedNonFull)
        return true
      } catch {
        setOrganizations((current) => current.map((o) => (o.id === orgId ? previous : o)))
        notify('Could not update organization members.', 'error')
        return false
      }
    },
    [organizations, notify],
  )

  const updateOrganizationAdmins = useCallback<ProjectsContextValue['updateOrganizationAdmins']>(
    async (orgId: string, rawAdmins: string[]) => {
      if (!isSuperAdmin) return false
      const previous = organizations.find((o) => o.id === orgId)
      if (!previous) return false

      const adminSet = new Set<string>([normalizeEmail(previous.ownerEmail)])
      for (const e of rawAdmins) {
        const normalized = normalizeEmail(e)
        if (normalized) adminSet.add(normalized)
      }
      const nextAdmins = [...adminSet]

      const existingMembers = new Map(previous.members.map((m) => [normalizeEmail(m.email), m]))
      for (const adminEmail of nextAdmins) {
        if (!existingMembers.has(adminEmail)) {
          existingMembers.set(adminEmail, { email: adminEmail, defaultCapacityHours: 40 })
        }
      }
      const nextMembers = [...existingMembers.values()]
      const updated: Organization = {
        ...previous,
        adminEmails: nextAdmins,
        members: nextMembers,
        memberEmails: nextMembers.map((m) => m.email),
        updatedAt: new Date().toISOString(),
      }

      setOrganizations((current) => current.map((o) => (o.id === orgId ? updated : o)))
      try {
        await projectsApi.organizations.save(updated)
        return true
      } catch {
        setOrganizations((current) => current.map((o) => (o.id === orgId ? previous : o)))
        notify('Could not update organization admins.', 'error')
        return false
      }
    },
    [isSuperAdmin, organizations, notify],
  )

  const deleteOrganization = useCallback<ProjectsContextValue['deleteOrganization']>(
    async (orgId: string) => {
      const previous = organizations.find((o) => o.id === orgId)
      if (!previous) return false
      setOrganizations((current) => current.filter((o) => o.id !== orgId))
      if (selectedOrgId === orgId) setSelectedOrgId('all')
      try {
        await projectsApi.organizations.remove(orgId)
        return true
      } catch {
        setOrganizations((current) => [...current, previous].sort((a, b) => a.name.localeCompare(b.name)))
        notify('Could not delete organization.', 'error')
        return false
      }
    },
    [organizations, selectedOrgId, notify],
  )

  const knownUsers: KnownDirectoryUser[] = useMemo(() => {
    const map = new Map<string, KnownDirectoryUser>()

    const upsert = (
      rawEmail: string,
      opts: { name?: string; roleLabel?: string; defaultCapacityHours?: number; orgId?: string },
    ) => {
      const email = normalizeEmail(rawEmail)
      if (!email) return
      const existing = map.get(email)
      const orgIds = existing ? [...existing.orgIds] : []
      if (opts.orgId && !orgIds.includes(opts.orgId)) orgIds.push(opts.orgId)
      map.set(email, {
        email,
        name: existing?.name || opts.name?.trim() || undefined,
        roleLabel: existing?.roleLabel || opts.roleLabel || 'Collaborator',
        defaultCapacityHours: existing?.defaultCapacityHours ?? opts.defaultCapacityHours ?? 40,
        orgIds,
      })
    }

    upsert(SUPER_ADMIN_EMAIL, { roleLabel: 'Super Admin' })
    for (const email of allowedFullUserEmails) {
      upsert(email, { roleLabel: isSuperAdminEmail(email) ? 'Super Admin' : 'Admin' })
    }
    for (const admin of workspaceAdmins) {
      upsert(admin.email, { name: admin.name, roleLabel: 'Admin' })
    }
    for (const org of organizations) {
      for (const member of org.members) {
        upsert(member.email, {
          name: member.name,
          roleLabel: isFullUserEmail(member.email) ? 'Admin' : org.name,
          defaultCapacityHours: member.defaultCapacityHours,
          orgId: org.id,
        })
      }
    }
    for (const project of projects) {
      for (const member of project.team) {
        upsert(member.email, {
          name: member.name,
          roleLabel: member.role === 'manager' ? 'Manager' : 'Collaborator',
          defaultCapacityHours: member.capacityHoursPerWeek,
        })
      }
    }
    for (const email of approvedEmails) {
      upsert(email, { roleLabel: 'Invited' })
    }

    return [...map.values()].sort((a, b) => a.email.localeCompare(b.email))
  }, [workspaceAdmins, organizations, projects, approvedEmails])

  const value = useMemo(
    () => ({
      status,
      projects,
      organizations,
      selectedOrgId,
      setSelectedOrgId,
      meMode,
      setMeMode,
      knownUsers,
      tasks,
      entries,
      runningTimer,
      timerBusy,
      inboxItems,
      inboxUnreadCount,
      inboxState,
      composer,
      reload,
      saveTask,
      moveTask,
      deleteTask,
      toggleSubtask,
      addProject,
      updateProject,
      updateProjectTeam,
      addOrganization,
      updateOrganization,
      updateOrganizationMembers,
      updateOrganizationAdmins,
      deleteOrganization,
      archiveProject,
      restoreProject,
      deleteProject,
      startTaskTimer,
      stopActiveTimer,
      discardActiveTimer,
      dismissInboxItem,
      markAllInboxRead,
      openComposer,
      closeComposer,
    }),
    [
      status,
      projects,
      organizations,
      selectedOrgId,
      meMode,
      knownUsers,
      tasks,
      entries,
      runningTimer,
      timerBusy,
      inboxItems,
      inboxUnreadCount,
      inboxState,
      composer,
      reload,
      saveTask,
      moveTask,
      deleteTask,
      toggleSubtask,
      addProject,
      updateProject,
      updateProjectTeam,
      addOrganization,
      updateOrganization,
      updateOrganizationMembers,
      updateOrganizationAdmins,
      deleteOrganization,
      archiveProject,
      restoreProject,
      deleteProject,
      startTaskTimer,
      stopActiveTimer,
      discardActiveTimer,
      dismissInboxItem,
      markAllInboxRead,
      openComposer,
      closeComposer,
    ],
  )

  const promptMilestone = milestonePrompt
    ? milestones.find((milestone) => milestone.id === milestonePrompt.milestoneId)
    : null

  return (
    <ProjectsContext.Provider value={value}>
      {children}
      <TaskComposer />

      {switchTimerPrompt && runningTimer ? (
        <ConfirmDialog
          title="Switch active timer?"
          description={`Timer is running on ${runningTimer.taskCode || runningTimer.taskTitle}. Stop and save it, then start ${switchTimerPrompt.code || switchTimerPrompt.title}?`}
          confirmLabel="Stop & switch"
          confirmTone="accent"
          cancelLabel="Keep current"
          onConfirm={() => {
            const targetTask = switchTimerPrompt
            const currentTimer = runningTimer
            setSwitchTimerPrompt(null)
            const elapsed = computeTimerElapsed(currentTimer.startedAt, Date.now())
            if (elapsed.exceedsTwelveHours) {
              setOverTwelveHoursPrompt({
                timer: currentTimer,
                rawMinutes: elapsed.rawMinutes,
                clampedMinutes: elapsed.clampedMinutes,
                wasCappedTo24h: elapsed.wasCappedTo24h,
                nextTaskAfterStop: targetTask,
              })
              return
            }
            void commitStopTimer(currentTimer, elapsed.clampedMinutes, targetTask)
          }}
          onCancel={() => setSwitchTimerPrompt(null)}
        />
      ) : null}

      {overTwelveHoursPrompt ? (
        <ConfirmDialog
          title="Timer ran over 12 hours"
          description={
            overTwelveHoursPrompt.wasCappedTo24h
              ? `This timer has been running for ${formatDuration(overTwelveHoursPrompt.rawMinutes)}. Save the maximum 24h (1440m) entry or keep it running/discard from the timer bar?`
              : `This timer has been running for ${formatDuration(overTwelveHoursPrompt.rawMinutes)}. Save this time entry on ${overTwelveHoursPrompt.timer.taskCode || overTwelveHoursPrompt.timer.taskTitle}?`
          }
          confirmLabel={`Save ${formatDuration(overTwelveHoursPrompt.clampedMinutes)}`}
          confirmTone="accent"
          cancelLabel="Keep running"
          onConfirm={() => {
            const pending = overTwelveHoursPrompt
            setOverTwelveHoursPrompt(null)
            void commitStopTimer(
              pending.timer,
              pending.clampedMinutes,
              pending.nextTaskAfterStop,
            )
          }}
          onCancel={() => setOverTwelveHoursPrompt(null)}
        />
      ) : null}

      {milestonePrompt ? (
        <ConfirmDialog
          title="Task done — tick the milestone too?"
          description={`"${milestonePrompt.taskTitle}" is linked to the study milestone "${
            promptMilestone?.title ?? 'this milestone'
          }". Mark it complete in Study?`}
          confirmLabel="Mark milestone done"
          confirmTone="accent"
          cancelLabel="Not yet"
          onConfirm={() => {
            toggleMilestone?.(milestonePrompt.milestoneId)
            setMilestonePrompt(null)
          }}
          onCancel={() => setMilestonePrompt(null)}
        />
      ) : null}
    </ProjectsContext.Provider>
  )
}
