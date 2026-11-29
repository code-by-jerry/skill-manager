import { stripUndefined } from '../clean'
import { seedProjects, seedTasks } from './mock'
import type { ProjectData } from './types'

const STORAGE_KEY = 'loop-projects-v1'

function read(): ProjectData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ProjectData> | null
    if (!parsed || !Array.isArray(parsed.projects) || !Array.isArray(parsed.tasks)) return null
    return { projects: parsed.projects, tasks: parsed.tasks }
  } catch {
    return null
  }
}

function write(data: ProjectData) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripUndefined(data)))
  } catch {
    // Private mode or a full quota — the app keeps working in memory.
  }
}

async function respond<T>(value: T): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, 240))
  return structuredClone(value)
}

export const projectsApi = {
  async getData(): Promise<ProjectData> {
    const stored = read()
    if (stored) return respond(stored)

    const seeded: ProjectData = { projects: seedProjects, tasks: seedTasks }
    write(seeded)
    return respond(seeded)
  },

  async saveData(data: ProjectData): Promise<void> {
    write(data)
  },
}
