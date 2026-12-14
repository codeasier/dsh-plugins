import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative } from 'node:path'
import { runInNewContext } from 'node:vm'

import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { apply, REPOSITORY_ROUTE } from './index'
import { resolveRepositories } from './repo'

type UnknownRecord = Record<string, unknown>

interface Summary {
  id: string
  displayTitle: string
  title?: string
  cwd?: string
  updatedAt: number
  running: boolean
  blank: boolean
  origin?: 'subagent'
  retainedBy: { mainView?: number }
}

interface Workspace {
  workspaceId: string
  path: string
  title: string
  sessionIds: string[]
  createdAt: string
  updatedAt: string
}

interface WorkspaceSnapshot {
  items: Workspace[]
  archivedSessionIds: string[]
  pinnedSessionIds: string[]
  phase: 'pending' | 'ready'
  state: 'idle' | 'loading' | 'error'
  error: null
}

interface SessionSnapshot {
  ids: string[]
  byId: Record<string, Summary>
}

interface Group {
  id: string
  name: string
}

interface State {
  version: number
  mode: string
  orcaLayout: 'native' | 'switcher' | 'activity'
  switcherProjectKey: string | null
  orderBy: string
  archivedFilter: string
  activeOnly: boolean
  font: string
  fontSize: number | 'sm' | 'md' | 'lg'
  groups: Group[]
  assignments: Record<string, string>
  projectNames: Record<string, string>
  sessionProjects?: Record<string, string>
  sessionNames?: Record<string, string>
  projectOrder: Record<string, string[]>
  sessionOrder: Record<string, string[]>
  collapsed: Record<string, boolean>
}

interface RepoEntry {
  path: string
  key: string
  root: string
  title: string
  main: boolean
  worktree: string
  worktrees?: Array<{
    path: string
    label: string
    branch?: string
    main: boolean
  }>
}

interface ProjectView {
  key: string
  projectId: string
  workspaceId: string | null
  workspaceIds: string[]
  memberPaths: string[]
  looseGroups?: Array<{
    key: string
    title: string
    path: string | null
    workspaceId: string | null
    sessions: Summary[]
  }>
  worktrees: Array<{
    workspaceId: string | null
    path: string
    label: string
    branch?: string
    main: boolean
    title: string
    sessionCount: number
    registered?: boolean
  }>
  groupId: string | null
  title: string | null
  path: string | null
  sessions: Summary[]
  pinnedFirst: Summary[]
  updatedAt: number
  isUngrouped: boolean
}

interface View {
  projects: ProjectView[]
  groups: Array<{ id: string; name: string; projects: ProjectView[] }>
  ungroupedProjects: ProjectView[]
  pinned: Array<{ session: Summary; project: ProjectView | null }>
  flat: Array<{ session: Summary; project: ProjectView }>
  searchResults: Array<{ session: Summary; project: ProjectView }>
  tree: Array<{ project: ProjectView; children: unknown[] }>
  workspaceBySession: Map<string, string>
  projectBySession: Map<string, ProjectView>
  migration: {
    candidates: Array<{
      sessionId: string
      title: string
      projectId: string
      projectTitle: string
    }>
    unmatched: number
    adopted: number
  }
  counts: { projects: number; sessions: number; pinned: number }
  hasProjects: boolean
}

interface Internals {
  defaultState(): State
  sanitizeState(raw: unknown): State
  sanitizeFontSize(value: unknown): number
  parseFontSizeInput(value: unknown): number | null
  resolveSessionStatus(
    ctx: { get(name: string): unknown },
    uiSession: { readonly sessionStatus?: unknown } | undefined,
  ): unknown
  fontMetrics(value: unknown): Record<string, string>
  resetOrcaAppearance(state: State): State
  getSharedState(): State
  updateSharedState(update: State | ((previous: State) => State)): State
  buildActivityGroups(
    entries: Array<{ session: Summary; project: ProjectView }>,
    statusMap?: ReadonlyMap<string, { running?: boolean; pendingInteraction?: unknown }>,
  ): {
    running: Array<{ session: Summary; project: ProjectView }>
    pending: Array<{ session: Summary; project: ProjectView }>
    recent: Array<{ session: Summary; project: ProjectView }>
  }
  buildView(input: {
    workspaceSnapshot: WorkspaceSnapshot
    sessionSnapshot: SessionSnapshot
    state: State
    statusMap?: ReadonlyMap<string, { running?: boolean; pendingInteraction?: unknown }>
    currentId?: string
    query?: string
    repoMap?: ReadonlyMap<string, RepoEntry>
  }): View
  createGroup(state: State, id: string, name: string): State
  assignProject(state: State, path: string, groupId: string | null): State
  renameProject(state: State, key: string, name: string): State
  deleteGroup(state: State, id: string): State
  moveProjectInOrder(
    state: State,
    path: string,
    groupId: string | null,
    orderedKeys: string[],
    anchorKey: string | null,
    position: 'before' | 'after',
    memberPaths?: string[],
    aliases?: ReadonlyMap<string, string>,
  ): State
  moveSessionInOrder(
    state: State,
    projectKey: string,
    sessionId: string,
    orderedIds: string[],
    anchorId: string | null,
    position: 'before' | 'after',
    memberPaths?: string[],
  ): State
  isCollapsed(state: State, key: string, defaultExpanded: boolean): boolean
  normalizePath(value: string): string
  isAncestor(parent: string, child: string): boolean
  isActiveSession(
    summary: Summary,
    statusMap?: ReadonlyMap<string, { running?: boolean; pendingInteraction?: unknown }>,
  ): boolean
  workspaceRepo(workspace: Workspace, repoMap?: ReadonlyMap<string, RepoEntry>): RepoEntry
  repoFromPathFallback(value: string): RepoEntry | null
  worktreeForSession(
    session: Pick<Summary, 'id' | 'cwd'>,
    project: Pick<ProjectView, 'path'> | null,
    workspaceBySession?: ReadonlyMap<string, string>,
  ): { label: string; main: boolean } | null
  worktreeFromPath(value: string): { label: string; main: boolean }
  sessionWorktree(
    session: Pick<Summary, 'cwd'>,
    project: Pick<ProjectView, 'path'> | null,
  ): { label: string; main: boolean } | null
}

interface ClientModule {
  inject: string[]
  apply(ctx: unknown): void
  __internals: Internals
}

interface Registration {
  id: string
  factory(require: (id: string) => unknown): ClientModule
}

const NOW = 1_700_000_000_000

function summary(
  id: string,
  displayTitle: string,
  updatedAt: number,
  cwd: string,
  overrides: Partial<Summary> = {},
): Summary {
  return {
    id,
    displayTitle,
    updatedAt,
    cwd,
    running: false,
    blank: false,
    retainedBy: {},
    ...overrides,
  }
}

function workspace(id: string, path: string, sessionIds: string[]): Workspace {
  return {
    workspaceId: id,
    path,
    title: path.split('/').at(-1) ?? path,
    sessionIds,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function snapshots(): { workspaceSnapshot: WorkspaceSnapshot; sessionSnapshot: SessionSnapshot } {
  const workspaceSnapshot: WorkspaceSnapshot = {
    items: [
      workspace('w-one', '/projects/one', ['s-one', 's-pinned', 's-blank']),
      workspace('w-two', '/projects/two', ['s-two', 's-archived']),
    ],
    archivedSessionIds: ['s-archived'],
    pinnedSessionIds: ['s-pinned'],
    phase: 'ready',
    state: 'idle',
    error: null,
  }
  const sessionSnapshot: SessionSnapshot = {
    ids: ['s-one', 's-pinned', 's-two', 's-archived', 's-blank', 's-loose'],
    byId: {
      's-one': summary('s-one', 'One', NOW - 1000, '/projects/one'),
      's-pinned': summary('s-pinned', 'Pinned', NOW - 500, '/projects/one'),
      's-two': summary('s-two', 'Two', NOW - 2000, '/projects/two'),
      's-archived': summary('s-archived', 'Archived', NOW - 3000, '/projects/two'),
      's-blank': summary('s-blank', 'New Session', NOW - 400, '/projects/one', {
        blank: true,
        retainedBy: { mainView: 1 },
      }),
      's-loose': summary('s-loose', 'Loose', NOW - 4000, '/elsewhere'),
    },
  }
  return { workspaceSnapshot, sessionSnapshot }
}

function consolidationSnapshots(): {
  workspaceSnapshot: WorkspaceSnapshot
  sessionSnapshot: SessionSnapshot
  repoMap: Map<string, RepoEntry>
  main: string
  feature: string
} {
  const main = '/projects/repo'
  const feature = '/projects/repo/.worktrees/feature-a'
  const workspaceSnapshot: WorkspaceSnapshot = {
    items: [
      workspace('w-main', main, ['s-main']),
      workspace('w-feature', feature, ['s-feature']),
      workspace('w-other', '/projects/other', ['s-other']),
    ],
    archivedSessionIds: [],
    pinnedSessionIds: [],
    phase: 'ready',
    state: 'idle',
    error: null,
  }
  const sessionSnapshot: SessionSnapshot = {
    ids: ['s-main', 's-feature', 's-other'],
    byId: {
      's-main': summary('s-main', 'Main', NOW - 1000, main),
      's-feature': summary('s-feature', 'Feature', NOW - 500, feature),
      's-other': summary('s-other', 'Other', NOW - 2000, '/projects/other'),
    },
  }
  const repoMap = new Map<string, RepoEntry>([
    [main, { path: main, key: main, root: main, title: 'repo', main: true, worktree: 'main' }],
    [
      feature,
      {
        path: feature,
        key: main,
        root: main,
        title: 'repo',
        main: false,
        worktree: 'feature-a',
      },
    ],
  ])
  return { workspaceSnapshot, sessionSnapshot, repoMap, main, feature }
}

let storageValue: string | null = null

function loadClient(): ClientModule {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let registration: Registration | undefined
  const document = {
    querySelector: () => null,
    createElement: () => ({
      dataset: {} as Record<string, string>,
      textContent: '',
      parentNode: null as unknown,
    }),
    head: {
      appendChild(node: { parentNode: unknown }) {
        node.parentNode = document.head
        return node
      },
      removeChild() {
        return undefined
      },
    },
  }
  const sandbox: UnknownRecord = {
    __ORCA_PROJECTS_TEST__: true,
    console,
    setTimeout,
    clearTimeout,
    document,
    window: {
      __ModuleLoader__: {
        load(value: unknown) {
          registration = value as Registration
        },
      },
      localStorage: {
        getItem: () => storageValue,
        setItem: (_key: string, value: string) => {
          storageValue = value
        },
      },
    },
  }
  runInNewContext(source, sandbox)
  if (registration === undefined)
    throw new Error('client bundle did not register with the module loader')
  return registration.factory((id) => {
    if (id === 'react') return React
    throw new Error(`unexpected client module request: ${id}`)
  })
}

function makeContext(data = snapshots()): {
  ctx: UnknownRecord
  registrations: Array<{ options: UnknownRecord; component: unknown }>
  injected: string[]
  localeCalls: unknown[][]
  renames: Array<{ sessionId: string; title: string }>
} {
  const registrations: Array<{ options: UnknownRecord; component: unknown }> = []
  const injected: string[] = []
  const localeCalls: unknown[][] = []
  const renames: Array<{ sessionId: string; title: string }> = []
  const { workspaceSnapshot, sessionSnapshot } = data
  const layoutSnapshot = { activePanelId: null }
  const statusSnapshot = new Map([
    ['s-one', { running: true, pendingInteraction: null, completionUnread: false }],
    ['s-pinned', { running: true, pendingInteraction: {}, completionUnread: false }],
    ['s-two', { running: false, pendingInteraction: null, completionUnread: true }],
  ])
  const services: Record<string, unknown> = {
    workspaces: {
      list: {
        getSnapshot: () => workspaceSnapshot,
        subscribe: () => () => undefined,
      },
    },
    sessions: {
      list: {
        getSnapshot: () => sessionSnapshot,
        subscribe: () => () => undefined,
      },
      using: async (
        sessionId: string,
        _options: unknown,
        operation: (reference: unknown) => Promise<unknown>,
      ) => {
        const reference = {
          sessionId,
          binding: {
            session: {
              rename: async (title: string) => ({ ok: true, value: { title, seq: 1 } }),
            },
          },
        }
        return operation(reference)
      },
    },
    uiWorkspace: {},
    uiSession: {
      sessionStatus: {
        getSnapshot: () => statusSnapshot,
        subscribe: () => () => undefined,
      },
    },
    remote: {
      session: {
        rename: async ({ sessionId, title }: { sessionId: string; title: string }) => {
          renames.push({ sessionId, title })
          return { ok: true, value: { title, seq: 1 } }
        },
      },
    },
    layout: {
      panelInfo: {
        getSnapshot: () => layoutSnapshot,
        subscribe: () => () => undefined,
      },
    },
  }
  const ctx = {
    get: (key: string) => services[key],
    locale: {
      bind: () => (key: string) => key,
      register(...args: unknown[]) {
        localeCalls.push(args)
        return () => undefined
      },
    },
    effect(factory: () => unknown) {
      const dispose = factory()
      return typeof dispose === 'function' ? dispose : () => undefined
    },
    slots: {
      inject(key: string, callback: () => unknown) {
        injected.push(key)
        return callback()
      },
      register(options: UnknownRecord, component: unknown) {
        registrations.push({ options, component })
        return () => undefined
      },
    },
  }
  return { ctx, registrations, injected, localeCalls, renames }
}

function project(view: View, path: string): ProjectView {
  const found = view.projects.find((entry) => entry.key === path)
  if (found === undefined) throw new Error(`project ${path} missing from view`)
  return found
}

function renderSidebar(state: Partial<State>, data = snapshots()): string {
  const client = loadClient()
  const { ctx, registrations } = makeContext(data)
  client.apply(ctx)
  const registration = registrations[0]
  if (registration === undefined || typeof registration.options.inject !== 'function') {
    throw new Error('sidebar registration missing its inject face')
  }
  storageValue = JSON.stringify({ ...client.__internals.defaultState(), ...state })
  return renderToString(
    React.createElement(registration.component as React.ComponentType<UnknownRecord>, {
      ...(registration.options.inject as () => UnknownRecord)(),
      t: (key: string) => key,
      wide: true,
    }),
  )
}

function renderSettings(state: Partial<State>): string {
  const client = loadClient()
  const { ctx, registrations } = makeContext()
  client.apply(ctx)
  const registration = registrations.find((entry) => entry.options.name === 'settings.section')
  if (registration === undefined) throw new Error('Orca settings section missing')
  storageValue = JSON.stringify({ ...client.__internals.defaultState(), ...state })
  return renderToString(
    React.createElement(registration.component as React.ComponentType<UnknownRecord>, {
      t: (key: string) => key,
      close: () => undefined,
    }),
  )
}

describe('client bundle', () => {
  it('registers a loader id equal to the package name', () => {
    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    expect(source).toContain('window.__ModuleLoader__.load({')
    expect(source).toContain("id: '@codeasier/dsh-plugin-orca-projects'")
  })

  it('keeps the pinned shelf in the outer sidebar scroller', () => {
    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const pinnedBody = source.match(/\.orca-pinned-body\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(pinnedBody).not.toContain('max-height')
    expect(pinnedBody).not.toContain('overflow-y')
    const root = source.match(/\.orca-root\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(root).toContain('max-height: 100cqh')
    expect(root).not.toContain('height: 100%')
    expect(source).toMatch(/\.orca-session-main\s*\{[^}]*font-size: var\(--orca-title-size\)/)
    expect(source).toMatch(/\.orca-project-head\s*\{[^}]*font-size: var\(--orca-title-size\)/)
  })

  it('renames a session through the Host session face and releases it', async () => {
    const client = loadClient()
    const { ctx, registrations, renames } = makeContext()
    client.apply(ctx)
    const registration = registrations[0]
    if (registration === undefined || typeof registration.options.inject !== 'function') {
      throw new Error('sidebar registration missing its inject face')
    }
    const injected = (registration.options.inject as () => UnknownRecord)() as {
      renameSession: (sessionId: string, title: string) => Promise<string>
    }
    expect(typeof injected.renameSession).toBe('function')
    await expect(injected.renameSession('s-one', 'Renamed')).resolves.toBe('Renamed')
    expect(renames).toEqual([{ sessionId: 's-one', title: 'Renamed' }])
  })

  it('falls back to a local title when the Host refuses write ownership', () => {
    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    expect(source).toContain('isWriteOwnedRefusal')
    expect(source).toMatch(/already owned by an active write handle/)
    expect(source).toContain('withSessionName(prev, sessionId, title)')
    expect(source).toContain("'session.renamedLocally'")
    expect(source).toContain("'session.nameReset'")
    const client = loadClient()
    const state = client.__internals.sanitizeState({
      ...client.__internals.defaultState(),
      sessionNames: { 's-one': 'Local title', '': 'dropped', 's-two': '  ' },
    })
    expect(state.sessionNames).toEqual({ 's-one': 'Local title' })
  })

  it('offers rename in the session menu', () => {
    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    expect(source).toContain("label: t('session.rename')")
    expect(source).toContain("kind: 'session-rename'")
    expect(source).toContain('renameById(current.sessionId, value)')
    expect(source).toContain("'session.rename': '重命名会话'")
  })

  it('exposes font and numeric text-size preferences on the sidebar root', () => {
    const html = renderSidebar({ mode: 'orca' })
    expect(html).toContain('data-font="mono"')
    expect(html).toContain('data-size="10"')
    expect(html).toContain('--orca-title-size:10px')
    const system = renderSidebar({ mode: 'orca', font: 'system' })
    expect(system).toContain('data-font="system"')
    const large = renderSidebar({ mode: 'orca', fontSize: 'lg' })
    expect(large).toContain('data-size="12"')
    expect(large).toContain('--orca-title-size:12px')
    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    expect(source).toContain("[data-font='mono']")
    expect(source).toContain("[data-font='jetbrains']")
    expect(source).toContain('style: fontMetrics(state.fontSize)')
    expect(source).not.toContain("[data-size='sm']")
    expect(source).not.toContain("[data-size='lg']")
  })

  it('supports every integer from 10 to 18 and preserves legacy metrics', () => {
    const client = loadClient()
    const { sanitizeFontSize, fontMetrics } = client.__internals
    expect(sanitizeFontSize('sm')).toBe(10)
    expect(sanitizeFontSize('md')).toBe(11)
    expect(sanitizeFontSize('lg')).toBe(12)
    expect(sanitizeFontSize(13)).toBe(13)
    expect(sanitizeFontSize(18)).toBe(18)
    expect(sanitizeFontSize(9)).toBe(10)
    expect(sanitizeFontSize(19)).toBe(18)
    expect(sanitizeFontSize(12.5)).toBe(10)
    expect(fontMetrics(10)).toMatchObject({
      '--orca-title-size': '10px',
      '--orca-title-lh': '15px',
      '--orca-row-min': '30px',
      '--orca-row-min-meta': '38px',
    })
    expect(fontMetrics(11)).toMatchObject({
      '--orca-row-min': '31px',
      '--orca-row-min-meta': '40px',
    })
    expect(fontMetrics(12)).toMatchObject({
      '--orca-row-min': '33px',
      '--orca-row-min-meta': '43px',
    })
    expect(fontMetrics(18)).toMatchObject({
      '--orca-title-size': '18px',
      '--orca-title-lh': '24px',
      '--orca-row-min': '39px',
      '--orca-row-min-meta': '49px',
    })
  })

  it('applies valid numeric input live and keeps invalid input editable until blur', () => {
    const client = loadClient()
    const { parseFontSizeInput } = client.__internals
    expect(parseFontSizeInput('13')).toBe(13)
    expect(parseFontSizeInput('10')).toBe(10)
    expect(parseFontSizeInput('18')).toBe(18)
    expect(parseFontSizeInput(14)).toBe(14)
    expect(parseFontSizeInput(' 15 ')).toBe(15)
    expect(parseFontSizeInput('')).toBeNull()
    expect(parseFontSizeInput('  ')).toBeNull()
    expect(parseFontSizeInput('9')).toBeNull()
    expect(parseFontSizeInput('19')).toBeNull()
    expect(parseFontSizeInput('12.5')).toBeNull()
    expect(parseFontSizeInput('1e1')).toBe(10)
    expect(parseFontSizeInput('abc')).toBeNull()
    expect(parseFontSizeInput(undefined)).toBeNull()

    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    expect(source).toContain('onChange: (event) => changeFontSizeDraft(event.currentTarget.value)')
    expect(source).toContain('onBlur: (event) => settleFontSizeDraft(event.currentTarget.value)')
    expect(source).toContain('const applied = applyFontSize(value)')
    expect(source).toContain('setFontSizeDraft(String(applied ?? state.fontSize))')
  })

  it('resolves the Session status table across DSH service layouts', () => {
    const client = loadClient()
    const { resolveSessionStatus } = client.__internals
    const status = { getSnapshot: () => new Map(), subscribe: () => () => {} }

    // DSH 0.2.2-rc.2+ provides the nested `uiSession.sessionStatus` service.
    const nested = {
      get: (name: string) => (name === 'uiSession.sessionStatus' ? status : undefined),
    }
    expect(resolveSessionStatus(nested, {})).toBe(status)
    expect(resolveSessionStatus(nested, undefined)).toBe(status)

    // Earlier releases exposed the same table as a plain `uiSession` property.
    expect(resolveSessionStatus({ get: () => undefined }, { sessionStatus: status })).toBe(status)

    // Current releases reject that property without the nested inject entry,
    // so a missing service must degrade to "no status source" instead of a
    // failed Client activation.
    const guarded = {
      get sessionStatus(): never {
        throw new Error('cannot get property "uiSession.sessionStatus" without inject')
      },
    }
    let resolved: unknown
    expect(() => {
      resolved = resolveSessionStatus({ get: () => undefined }, guarded)
    }).not.toThrow()
    expect(resolved).toBeUndefined()
    expect(resolveSessionStatus({ get: () => undefined }, undefined)).toBeUndefined()

    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    expect(source).toContain('const sessionStatus = resolveSessionStatus(ctx, uiSession)')
    expect(source).not.toContain('uiSession?.sessionStatus')
  })

  it('registers a dedicated Orca settings section and icon', () => {
    const client = loadClient()
    const { ctx, registrations, injected } = makeContext()
    client.apply(ctx)
    expect(injected).toContain('settings.section')
    expect(injected).toContain('settings.section.icon')
    const section = registrations.find((entry) => entry.options.name === 'settings.section')
    expect(section?.options).toMatchObject({
      id: 'orca-projects',
      order: 55,
      locale: 'orcaSidebar',
    })
    if (!section || typeof section.options.label !== 'function') {
      throw new Error('localized settings label missing')
    }
    expect(section.options.label()).toBe('settings.nav')
    expect(
      registrations.some(
        (entry) =>
          entry.options.name === 'settings.section.icon' && entry.options.id === 'orca-projects',
      ),
    ).toBe(true)
  })

  it('renders layout, font, size, preview, and reset controls in Settings', () => {
    const html = renderSettings({ orcaLayout: 'activity', font: 'system', fontSize: 'lg' })
    expect(html).toContain('orca-settings')
    expect(html).toContain('data-orca-layout="activity"')
    expect(html).toContain('data-font="system"')
    expect(html).toContain('data-size="12"')
    expect(html).toContain('type="range"')
    expect(html).toContain('type="number"')
    expect(html).toContain('min="10"')
    expect(html).toContain('max="18"')
    expect(html).toContain('settings.title')
    expect(html).toContain('settings.preview')
    expect(html).toContain('settings.reset')
    expect(html).toContain('layout.native')
    expect(html).toContain('layout.switcher')
    expect(html).toContain('layout.activity')
    expect(html).toContain('aria-pressed="true"')
  })

  it('persists shared appearance changes for both Settings and the sidebar', () => {
    storageValue = null
    const client = loadClient()
    const next = client.__internals.updateSharedState((previous) => ({
      ...previous,
      orcaLayout: 'switcher',
      font: 'jetbrains',
      fontSize: 'md',
    }))
    expect(next.orcaLayout).toBe('switcher')
    expect(client.__internals.getSharedState().font).toBe('jetbrains')
    expect(JSON.parse(storageValue || '{}')).toMatchObject({
      orcaLayout: 'switcher',
      font: 'jetbrains',
      fontSize: 11,
    })
  })

  it('restores Orca mode as well as appearance defaults from non-Orca views', () => {
    const client = loadClient()
    const previous = {
      ...client.__internals.defaultState(),
      mode: 'flat',
      orcaLayout: 'activity' as const,
      font: 'system',
      fontSize: 'lg' as const,
      groups: [{ id: 'g-keep', name: 'Keep me' }],
    }
    const reset = client.__internals.resetOrcaAppearance(previous)
    expect(reset).toMatchObject({
      mode: 'orca',
      orcaLayout: 'native',
      font: 'mono',
      fontSize: 10,
      groups: previous.groups,
    })
  })

  it('removes duplicate appearance controls from the sidebar view menu', () => {
    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const viewMenu =
      source.match(
        /const openViewMenu = \(event\) => \{([\s\S]*?)openMenuAtRect\(rect, items, 228\)/,
      )?.[1] || ''
    expect(viewMenu).not.toContain("t('appearance.font')")
    expect(viewMenu).not.toContain("t('appearance.size')")
    expect(viewMenu).not.toContain('setFont(')
    expect(viewMenu).not.toContain('setFontSize(')
    expect(source).toContain('settings.section')
  })

  it('defaults existing installations to Native Flow and sanitizes layout state', () => {
    const client = loadClient()
    expect(client.__internals.defaultState().orcaLayout).toBe('native')
    const legacy = client.__internals.sanitizeState({ version: 1, mode: 'orca' })
    expect(legacy.orcaLayout).toBe('native')
    expect(legacy.switcherProjectKey).toBeNull()
    const state = client.__internals.sanitizeState({
      ...client.__internals.defaultState(),
      orcaLayout: 'activity',
      switcherProjectKey: '/projects/one/',
    })
    expect(state.orcaLayout).toBe('activity')
    expect(state.switcherProjectKey).toBe('/projects/one')
    expect(
      client.__internals.sanitizeState({
        ...client.__internals.defaultState(),
        orcaLayout: 'unknown',
      }).orcaLayout,
    ).toBe('native')
  })

  it('renders all three Orca layouts with their distinct navigation', () => {
    const native = renderSidebar({ mode: 'orca', orcaLayout: 'native' })
    expect(native).toContain('data-orca-layout="native"')
    expect(native).toContain('data-sidebar-list-area')
    expect(native).toContain('orca-pinned-group')
    expect(native).not.toContain('orca-project-switcher')

    const switcher = renderSidebar({ mode: 'orca', orcaLayout: 'switcher' })
    expect(switcher).toContain('data-orca-layout="switcher"')
    expect(switcher).toContain('orca-project-switcher')
    expect(switcher).toContain('data-project-key="/projects/one"')
    expect(switcher).toContain('orca-switcher-tabs')
    expect(switcher).toContain('aria-pressed="true"')

    const activity = renderSidebar({ mode: 'orca', orcaLayout: 'activity' })
    expect(activity).toContain('data-orca-layout="activity"')
    expect(activity).toContain('orca-activity-filters')
    expect(activity).toContain('data-activity-filter="all"')
    expect(activity).toContain('activity.pending')
    expect(activity).toContain('activity.running')
    expect(activity).toContain('activity.recent')
  })

  it('keeps running, pending, and recent activity mutually exclusive', () => {
    const client = loadClient()
    const data = snapshots()
    const state = client.__internals.defaultState()
    const statusMap = new Map([
      ['s-one', { running: true, pendingInteraction: null }],
      ['s-pinned', { running: true, pendingInteraction: {} }],
      ['s-two', { running: false, pendingInteraction: null }],
    ])
    const view = client.__internals.buildView({
      ...data,
      state,
      statusMap,
      currentId: 's-blank',
    })
    const groups = client.__internals.buildActivityGroups(view.flat, statusMap)
    expect(groups.pending.map((entry) => entry.session.id)).toEqual(['s-pinned'])
    expect(groups.running.map((entry) => entry.session.id)).toEqual(['s-one'])
    expect(groups.recent.map((entry) => entry.session.id)).toContain('s-two')
    const ids = [...groups.pending, ...groups.running, ...groups.recent].map(
      (entry) => entry.session.id,
    )
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toHaveLength(view.flat.length)
  })

  it('caps the initial recent activity batch while keeping active sections visible', () => {
    const data = snapshots()
    const target = data.workspaceSnapshot.items[1]
    if (!target) throw new Error('missing activity test workspace')
    for (let index = 0; index < 45; index += 1) {
      const id = `extra-${index}`
      target.sessionIds.push(id)
      data.sessionSnapshot.ids.push(id)
      data.sessionSnapshot.byId[id] = summary(
        id,
        `Extra ${index}`,
        NOW - 10_000 - index,
        '/projects/two',
      )
    }
    const html = renderSidebar({ mode: 'orca', orcaLayout: 'activity' }, data)
    expect(html.match(/data-session-id=/g) || []).toHaveLength(42)
    expect(html).toContain('sessions.showMoreBatch')
    expect(html).toContain('activity.pending')
    expect(html).toContain('activity.running')

    const blank = data.sessionSnapshot.byId['s-blank']
    const oldest = data.sessionSnapshot.byId['extra-44']
    if (!blank || !oldest) throw new Error('missing current-session pagination fixtures')
    blank.retainedBy = {}
    oldest.retainedBy = { mainView: 1 }
    const withOldCurrent = renderSidebar({ mode: 'orca', orcaLayout: 'activity' }, data)
    expect(withOldCurrent.match(/data-session-id=/g) || []).toHaveLength(43)
    expect(withOldCurrent).toContain('data-session-id="extra-44"')
  })

  it('declares the Orca layout submenu and accessible menu behavior', () => {
    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    expect(source).toContain('children: ORCA_LAYOUTS.map')
    expect(source).toContain(`t(\`layout.\${layout}\`)`)
    expect(source).toContain("'aria-haspopup': hasChildren ? 'menu' : undefined")
    expect(source).toContain("event.key === 'ArrowRight'")
    expect(source).toContain("event.key === 'ArrowLeft' && submenu")
    expect(source).toContain('menuReturnFocus.current = document.activeElement')
    expect(source).toContain('useSectionScroller')
    expect(source).toContain('sectionScroller?.bindScrollerRef')
  })

  it('keeps dialog cancellation and focus containment safe by default', () => {
    const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    expect(source).toContain('dialog.danger && cancelRef.current')
    expect(source).toContain("event.key !== 'Tab' || !dialogRef.current")
    expect(source).toContain("document.addEventListener('keydown', onKeyDown, true)")
    expect(source).toContain('restoreFocus(previous)')
    expect(source).toContain('restoreFocus(target)')
    expect(source).toContain("'.orca-project-head, .orca-group-head, .orca-session-main'")
    expect(source).toContain('ref: cancelRef')
  })

  it('registers the browser with a negative priority and the plugin locale namespace', () => {
    const client = loadClient()
    const { ctx, registrations, injected, localeCalls } = makeContext()

    client.apply(ctx)

    expect(client.inject).toEqual(
      expect.arrayContaining(['slots', 'locale', 'workspaces', 'sessions', 'uiWorkspace']),
    )
    expect(injected).toContain('sidebar.workspaces')
    expect(
      registrations.filter((entry) => entry.options.name === 'sidebar.workspaces'),
    ).toHaveLength(1)
    expect(registrations[0]?.options).toMatchObject({
      name: 'sidebar.workspaces',
      priority: -1,
      locale: 'orcaSidebar',
    })
    expect(typeof registrations[0]?.component).toBe('function')
    expect(localeCalls[0]?.[0]).toBe('orcaSidebar')
    expect(localeCalls[0]?.[1]).toHaveProperty('en')
    expect(localeCalls[0]?.[1]).toHaveProperty('zh')
  })

  it('renders every grouping mode without crashing', () => {
    const client = loadClient()
    const { ctx, registrations } = makeContext()
    client.apply(ctx)
    const registration = registrations[0]
    if (registration === undefined) throw new Error('plugin registered no sidebar')
    if (typeof registration.options.inject !== 'function') {
      throw new Error('sidebar registration did not declare its inject face')
    }
    const injected = (registration.options.inject as () => UnknownRecord)()
    const component = registration.component as React.ComponentType<UnknownRecord>
    const props: UnknownRecord = {
      ...injected,
      t: (key: string) => key,
      wide: true,
    }
    const baseState = {
      version: 1,
      orderBy: 'manual',
      archivedFilter: 'all',
      groups: [{ id: 'g-client', name: 'Client work' }],
      assignments: { '/projects/one': 'g-client' },
      projectNames: {},
      projectOrder: { 'g-client': ['/projects/one'] },
      sessionOrder: { '/projects/one': ['s-one'] },
      collapsed: {},
    }

    const rendered = new Map<string, string>()
    for (const mode of ['orca', 'workspace', 'workspace-tree', 'flat']) {
      storageValue = JSON.stringify({ ...baseState, mode })
      const html = renderToString(React.createElement(component, props))
      expect(html).toContain('orca-root')
      rendered.set(mode, html)
    }
    const flat = rendered.get('flat') ?? ''
    expect(flat).toContain('orca-spinner')
    expect(flat).toContain('is-completed')
    expect(flat).toContain('is-pending')
  })
})

describe('sidebar review regressions', () => {
  it('prioritizes a pending interaction over a simultaneously running session', () => {
    const html = renderSidebar({ mode: 'flat' })
    const pendingRow = html.split('data-session-id="s-pinned"')[1]?.split('data-session-id=')[0]
    expect(pendingRow).toContain('is-pending')
    expect(pendingRow).not.toContain('orca-spinner')
    expect(html).toContain('orca-spinner')
  })

  it.each(['orca', 'workspace-tree'])('keeps loose sessions accessible in %s', (mode) => {
    const html = renderSidebar({
      mode,
      groups: [{ id: 'g-empty', name: 'Empty group' }],
      collapsed: { loose: false, 'lg:/elsewhere': false },
    })
    expect(html).toContain('orca-group--loose')
    expect(html).toContain('orca-loose-workspace')
    expect(html).not.toContain('data-project-key="__ungrouped__"')
    expect(html.match(/data-session-id="s-loose"/g)).toHaveLength(1)
  })

  it('exposes expansion, current-session and live-status semantics', () => {
    const html = renderSidebar({ mode: 'orca', collapsed: { pinned: false } })
    expect(html).toContain('aria-expanded="true"')
    expect(html).toContain('aria-current="page"')
    expect(html).toContain('orca-project has-current')
    expect(html).toContain('role="img" aria-label="session.status.idle"')
    expect(html).toContain('role="img" aria-label="session.status.pending"')
    expect(html).toMatch(/class="orca-session[^"]*has-meta/)
  })

  it('sorts projects by recent sessions without requiring custom groups', () => {
    const data = snapshots()
    const latest = data.sessionSnapshot.byId['s-two']
    if (latest === undefined) throw new Error('missing second project session')
    latest.updatedAt = NOW
    const html = renderSidebar({ orderBy: 'updated' }, data)
    expect(html.indexOf('data-project-key="/projects/two"')).toBeLessThan(
      html.indexOf('data-project-key="/projects/one"'),
    )
  })

  it('uses manual project order and enables project and session dragging without groups', () => {
    const html = renderSidebar({
      orderBy: 'manual',
      projectOrder: { __ungrouped__: ['/projects/two', '/projects/one'] },
      collapsed: { 'p:/projects/one': false },
    })
    expect(html.indexOf('data-project-key="/projects/two"')).toBeLessThan(
      html.indexOf('data-project-key="/projects/one"'),
    )
    expect(html).toMatch(/class="orca-project-head"[^>]*draggable="true"/)
    expect(html).toMatch(/class="orca-session-main[^"]*"[^>]*draggable="true"/)
  })
})

describe('orca view model', () => {
  it('keeps a pinned session in its project and also lists it in the pinned shelf', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot } = snapshots()
    const view = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      state: internals.defaultState(),
    })

    expect(view.pinned.map((entry) => entry.session.id)).toEqual(['s-pinned'])
    expect(project(view, '/projects/one').sessions.map((entry) => entry.id)).toEqual([
      's-pinned',
      's-one',
    ])
    expect(view.counts).toEqual({ projects: 2, sessions: 4, pinned: 1 })
  })

  it('moves a project into a custom group and returns it to ungrouped when the group is deleted', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot } = snapshots()
    let state = internals.createGroup(internals.defaultState(), 'g-client', 'Client work')
    state = internals.assignProject(state, '/projects/one', 'g-client')

    const grouped = internals.buildView({ workspaceSnapshot, sessionSnapshot, state })
    expect(grouped.groups[0]?.name).toBe('Client work')
    expect(grouped.groups[0]?.projects.map((entry) => entry.key)).toEqual(['/projects/one'])
    expect(grouped.ungroupedProjects.map((entry) => entry.key)).toEqual(['/projects/two'])

    const removed = internals.deleteGroup(state, 'g-client')
    const ungrouped = internals.buildView({ workspaceSnapshot, sessionSnapshot, state: removed })
    expect(ungrouped.groups).toEqual([])
    expect(ungrouped.ungroupedProjects.map((entry) => entry.key)).toEqual([
      '/projects/one',
      '/projects/two',
    ])
  })

  it('moves a dragged project to the end of the target group order', () => {
    const client = loadClient()
    const internals = client.__internals
    let state = internals.createGroup(internals.defaultState(), 'g-client', 'Client work')
    state = internals.assignProject(state, '/projects/one', 'g-client')
    state = internals.moveProjectInOrder(
      state,
      '/projects/two',
      'g-client',
      ['/projects/one'],
      null,
      'after',
    )

    expect(state.assignments['/projects/two']).toBe('g-client')
    expect(state.projectOrder['g-client']).toEqual(['/projects/one', '/projects/two'])
  })

  it('filters archived sessions without losing the pinned shelf', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot } = snapshots()
    const state = { ...internals.defaultState(), archivedFilter: 'all' }
    const view = internals.buildView({ workspaceSnapshot, sessionSnapshot, state })
    expect(project(view, '/projects/two').sessions.map((entry) => entry.id)).toEqual([
      's-two',
      's-archived',
    ])

    const only = { ...state, archivedFilter: 'only' }
    const archived = internals.buildView({ workspaceSnapshot, sessionSnapshot, state: only })
    expect(archived.pinned).toEqual([])
    expect(project(archived, '/projects/two').sessions.map((entry) => entry.id)).toEqual([
      's-archived',
    ])
  })

  it('hides blank sessions except the current one', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot } = snapshots()
    const hidden = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      state: internals.defaultState(),
    })
    expect(project(hidden, '/projects/one').sessions.some((entry) => entry.id === 's-blank')).toBe(
      false,
    )

    const visible = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      state: internals.defaultState(),
      currentId: 's-blank',
    })
    expect(project(visible, '/projects/one').sessions.some((entry) => entry.id === 's-blank')).toBe(
      true,
    )
  })

  it('searches session titles and project paths', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot } = snapshots()
    const view = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      state: internals.defaultState(),
      query: 'two',
    })
    expect(view.searchResults.map((entry) => entry.session.id)).toEqual(['s-two'])
  })

  it('persists a manual session order and sorts the project by it', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot } = snapshots()
    let state = internals.defaultState()
    state = internals.moveSessionInOrder(
      state,
      '/projects/one',
      's-one',
      ['s-pinned', 's-one'],
      's-pinned',
      'before',
    )
    state = { ...state, orderBy: 'manual' }
    const view = internals.buildView({ workspaceSnapshot, sessionSnapshot, state })
    expect(project(view, '/projects/one').sessions.map((entry) => entry.id)).toEqual([
      's-one',
      's-pinned',
    ])
  })

  it('keeps hidden positions when reordering visible projects and sessions', () => {
    const internals = loadClient().__internals
    const state = {
      ...internals.defaultState(),
      orderBy: 'manual',
      projectOrder: { __ungrouped__: ['/one/worktree', '/idle', '/two'] },
      sessionOrder: { '/one/worktree': ['active-a', 'idle', 'active-b', 'archived'] },
    }
    const movedProjects = internals.moveProjectInOrder(
      state,
      '/two',
      null,
      ['/one', '/two'],
      '/one',
      'before',
      undefined,
      new Map([['/one/worktree', '/one']]),
    )
    expect(movedProjects.projectOrder.__ungrouped__).toEqual(['/two', '/idle', '/one'])

    const movedSessions = internals.moveSessionInOrder(
      state,
      '/one',
      'active-b',
      ['active-a', 'active-b'],
      'active-a',
      'before',
      ['/one/worktree'],
    )
    expect(movedSessions.sessionOrder['/one']).toEqual(['active-b', 'idle', 'active-a', 'archived'])
  })

  it.each([
    ['the canonical order slot', ['/one/worktree-2', '/idle', '/two', '/one']],
    ['the first present member slot', ['/one/worktree-2', '/idle', '/two', '/one/worktree-1']],
  ])('uses %s instead of an earlier legacy alias', (_label, storedOrder) => {
    const internals = loadClient().__internals
    const state = {
      ...internals.defaultState(),
      orderBy: 'manual',
      projectOrder: { __ungrouped__: storedOrder },
    }
    const moved = internals.moveProjectInOrder(
      state,
      '/two',
      null,
      ['/two', '/one'],
      '/one',
      'after',
      undefined,
      new Map([
        ['/one/worktree-1', '/one'],
        ['/one/worktree-2', '/one'],
      ]),
    )
    expect(moved.projectOrder.__ungrouped__).toEqual(['/idle', '/one', '/two'])
  })

  it('sanitizes persisted state and ignores unknown modes', () => {
    const client = loadClient()
    const internals = client.__internals
    const fallback = internals.sanitizeState({ version: 1, mode: 'unknown' })
    expect(fallback.mode).toBe('orca')

    const state = internals.sanitizeState({
      version: 1,
      mode: 'workspace',
      archivedFilter: 'only',
      activeOnly: true,
      groups: [
        { id: 'g1', name: 'Client' },
        { id: 'g1', name: 'duplicate' },
      ],
      assignments: { '/projects/one': 'g1', '/projects/two': 42 },
      sessionProjects: { 's-one': '/projects/one', 's-two': 42, '': '/projects/two' },
      projectOrder: { g1: ['/projects/one', 7] },
      sessionOrder: { '/projects/one': ['s-one'] },
      collapsed: { ['p:' + '/projects/one']: true },
    })
    expect(state.groups).toEqual([{ id: 'g1', name: 'Client' }])
    expect(state.assignments).toEqual({ '/projects/one': 'g1' })
    expect(state.sessionProjects).toEqual({ 's-one': '/projects/one' })
    expect(state.projectOrder.g1).toEqual(['/projects/one'])
    expect(state.sessionOrder['/projects/one']).toEqual(['s-one'])
    expect(state.collapsed['p:/projects/one']).toBe(true)
    expect(state.activeOnly).toBe(true)
  })

  it('labels the main directory and named worktrees', () => {
    const client = loadClient()
    const internals = client.__internals
    expect(internals.worktreeFromPath('/projects/one')).toEqual({ label: 'main', main: true })
    expect(internals.worktreeFromPath('/projects/one/.worktrees/feature-a')).toEqual({
      label: 'feature-a',
      main: false,
    })
    expect(internals.worktreeFromPath('/Users/test1/orca/workspaces/msinsight/2.0-review')).toEqual(
      { label: '2.0-review', main: false },
    )

    const project = { path: '/projects/one' }
    expect(internals.sessionWorktree({ cwd: '/projects/one' }, project)).toEqual({
      label: 'main',
      main: true,
    })
    expect(
      internals.sessionWorktree({ cwd: '/projects/one/.worktrees/feature-a/src' }, project),
    ).toEqual({ label: 'feature-a', main: false })
    expect(internals.sessionWorktree({ cwd: '/projects/one' }, null)).toBeNull()
  })

  it('filters to active sessions in Orca mode', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot } = snapshots()
    const statusMap = new Map([
      ['s-one', { running: true }],
      ['s-pinned', { running: false }],
      ['s-two', { running: false }],
      ['s-loose', { running: true }],
    ])
    const state = { ...internals.defaultState(), activeOnly: true, mode: 'orca' }
    const view = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      statusMap,
      state,
    })

    expect(view.projects.map((entry) => entry.key)).toEqual(['/projects/one', '__ungrouped__'])
    expect(project(view, '/projects/one').sessions.map((entry) => entry.id)).toEqual(['s-one'])
    expect(view.pinned).toEqual([])
    expect(view.counts).toEqual({ projects: 1, sessions: 2, pinned: 0 })
  })

  it('treats a pending interaction as active even when the session is not running', () => {
    const client = loadClient()
    const internals = client.__internals
    const source = snapshots().sessionSnapshot.byId['s-two']
    if (source === undefined) throw new Error('s-two summary missing')
    const summary = { ...source, running: false }
    const statusMap = new Map([
      ['s-two', { running: false, pendingInteraction: { kind: 'approval' } }],
    ])
    expect(internals.isActiveSession(summary, statusMap)).toBe(true)
  })

  it('consolidates worktrees under one project using host repository identities', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot, repoMap, main, feature } = consolidationSnapshots()
    const view = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      repoMap,
      state: internals.defaultState(),
    })

    expect(view.projects.map((entry) => entry.key)).toEqual([main, '/projects/other'])
    const consolidated = project(view, main)
    expect(consolidated.title).toBe('repo')
    expect(consolidated.path).toBe(main)
    expect(consolidated.sessions.map((entry) => entry.id)).toEqual(['s-feature', 's-main'])
    expect(consolidated.workspaceIds).toEqual(['w-main', 'w-feature'])
    expect(consolidated.worktrees.map((entry) => entry.label)).toEqual(['main', 'feature-a'])
    expect(view.workspaceBySession.get('s-feature')).toBe(feature)
    const featureSession = sessionSnapshot.byId['s-feature']
    if (featureSession === undefined) throw new Error('s-feature summary missing')
    expect(
      internals.worktreeForSession(featureSession, consolidated, view.workspaceBySession),
    ).toEqual({ label: 'feature-a', main: false })
    expect(view.counts.projects).toBe(2)
  })

  it('detects loose sessions by cwd and adopts them through external project mappings', () => {
    const internals = loadClient().__internals
    const base = snapshots()
    const sessionSnapshot: SessionSnapshot = {
      ids: [...base.sessionSnapshot.ids, 's-inside'],
      byId: {
        ...base.sessionSnapshot.byId,
        's-inside': summary('s-inside', 'Inside', NOW - 100, '/projects/one/src'),
      },
    }
    const initial = internals.buildView({
      workspaceSnapshot: base.workspaceSnapshot,
      sessionSnapshot,
      state: internals.defaultState(),
    })
    expect(initial.migration.candidates).toEqual([
      {
        sessionId: 's-inside',
        title: 'Inside',
        projectId: '/projects/one',
        projectTitle: 'one',
      },
    ])
    expect(initial.migration.unmatched).toBe(1)
    expect(project(initial, '__ungrouped__').sessions.map((entry) => entry.id)).toContain(
      's-inside',
    )

    const migratedState = {
      ...internals.defaultState(),
      sessionProjects: { 's-inside': '/projects/one' },
    }
    const migrated = internals.buildView({
      workspaceSnapshot: base.workspaceSnapshot,
      sessionSnapshot,
      state: migratedState,
    })
    expect(project(migrated, '/projects/one').sessions.map((entry) => entry.id)).toContain(
      's-inside',
    )
    expect(project(migrated, '__ungrouped__').sessions.map((entry) => entry.id)).not.toContain(
      's-inside',
    )
    expect(migrated.migration.candidates).toEqual([])
    expect(migrated.projectBySession.get('s-inside')?.key).toBe('/projects/one')
  })

  it('matches and retains projects whose only active sessions are migrated', () => {
    const internals = loadClient().__internals
    const { workspaceSnapshot, sessionSnapshot: baseline } = snapshots()
    const sessionSnapshot = {
      ids: [...baseline.ids, 's-inside'],
      byId: {
        ...baseline.byId,
        's-inside': summary('s-inside', 'Active', NOW - 1, '/projects/one/src'),
      },
    }
    const input = {
      workspaceSnapshot,
      sessionSnapshot,
      statusMap: new Map([['s-inside', { running: true }]]),
    }
    const state = { ...internals.defaultState(), activeOnly: true }
    const unadopted = internals.buildView({ ...input, state })
    expect(
      unadopted.migration.candidates.map(({ sessionId, projectId }) => [sessionId, projectId]),
    ).toEqual([['s-inside', '/projects/one']])
    expect(unadopted.counts.projects).toBe(0)

    const adopted = internals.buildView({
      ...input,
      state: { ...state, sessionProjects: { 's-inside': '/projects/one' } },
    })
    expect(adopted.projectBySession.get('s-inside')?.key).toBe('/projects/one')
    expect(adopted.projects.map(({ key }) => key)).toEqual(['/projects/one'])
    expect(adopted.migration.candidates).toEqual([])
  })

  it('allows an external project mapping even when cwd does not match', () => {
    const internals = loadClient().__internals
    const base = snapshots()
    const state = {
      ...internals.defaultState(),
      sessionProjects: { 's-loose': '/projects/one' },
    }
    const view = internals.buildView({
      workspaceSnapshot: base.workspaceSnapshot,
      sessionSnapshot: base.sessionSnapshot,
      state,
    })
    expect(project(view, '/projects/one').sessions.map((entry) => entry.id)).toContain('s-loose')
    expect(view.migration.candidates).toEqual([])
    expect(view.migration.unmatched).toBe(0)
    expect(view.projects.some((entry) => entry.isUngrouped)).toBe(false)
    expect(view.projectBySession.get('s-loose')?.key).toBe('/projects/one')
  })

  it('ignores external session mappings outside Orca-like mode', () => {
    const internals = loadClient().__internals
    const base = snapshots()
    const state = {
      ...internals.defaultState(),
      mode: 'workspace',
      sessionProjects: { 's-loose': '/projects/one' },
    }
    const view = internals.buildView({
      workspaceSnapshot: base.workspaceSnapshot,
      sessionSnapshot: base.sessionSnapshot,
      state,
    })
    expect(project(view, '/projects/one').sessions.map((entry) => entry.id)).not.toContain(
      's-loose',
    )
    expect(project(view, '__ungrouped__').sessions.map((entry) => entry.id)).toContain('s-loose')
    expect(view.migration.candidates).toEqual([])
  })

  it('groups unassigned sessions by their workspace directory', () => {
    const internals = loadClient().__internals
    const base = snapshots()
    const sessionSnapshot: SessionSnapshot = {
      ids: [...base.sessionSnapshot.ids, 's-inside'],
      byId: {
        ...base.sessionSnapshot.byId,
        's-inside': summary('s-inside', 'Inside', NOW - 100, '/projects/one/src'),
      },
    }
    const view = internals.buildView({
      workspaceSnapshot: base.workspaceSnapshot,
      sessionSnapshot,
      state: internals.defaultState(),
    })
    const loose = project(view, '__ungrouped__')
    expect(
      loose.looseGroups?.map((group) => ({
        title: group.title,
        path: group.path,
        count: group.sessions.length,
      })),
    ).toEqual([
      { title: 'elsewhere', path: '/elsewhere', count: 1 },
      { title: 'one', path: '/projects/one', count: 1 },
    ])
  })

  it('shows Host-discovered worktrees when only the main workspace is registered', () => {
    const client = loadClient()
    const internals = client.__internals
    const main = '/projects/repo'
    const feature = '/projects/repo/.worktrees/feature-a'
    const workspaceSnapshot: WorkspaceSnapshot = {
      items: [workspace('w-main', main, ['s-main'])],
      archivedSessionIds: [],
      pinnedSessionIds: [],
      phase: 'ready',
      state: 'idle',
      error: null,
    }
    const sessionSnapshot: SessionSnapshot = {
      ids: ['s-main'],
      byId: { 's-main': summary('s-main', 'Main', NOW, main) },
    }
    const repoMap = new Map<string, RepoEntry>([
      [
        main,
        {
          path: main,
          key: main,
          root: main,
          title: 'repo',
          main: true,
          worktree: 'main',
          worktrees: [
            { path: main, label: 'main', branch: 'main', main: true },
            { path: feature, label: 'feature-a', branch: 'feature-a', main: false },
          ],
        },
      ],
    ])
    const view = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      repoMap,
      state: internals.defaultState(),
    })
    const consolidated = project(view, main)
    expect(consolidated.worktrees.map((entry) => entry.label)).toEqual(['main', 'feature-a'])
    expect(consolidated.worktrees.find((entry) => entry.label === 'feature-a')).toMatchObject({
      path: feature,
      workspaceId: null,
      registered: false,
      branch: 'feature-a',
      main: false,
    })
    expect(consolidated.sessions.map((entry) => entry.id)).toEqual(['s-main'])
  })

  it.each(['workspace', 'workspace-tree', 'flat'])(
    'keeps checkout labels without consolidating directory groups in %s',
    (mode) => {
      const internals = loadClient().__internals
      const { workspaceSnapshot, sessionSnapshot, repoMap, main, feature } =
        consolidationSnapshots()
      const view = internals.buildView({
        workspaceSnapshot,
        sessionSnapshot,
        repoMap,
        state: { ...internals.defaultState(), mode },
      })
      expect(view.projects.map((entry) => entry.key)).toEqual([main, feature, '/projects/other'])
      const checkout = project(view, feature)
      expect(checkout.path).toBe(feature)
      expect(checkout.worktrees[0]).toMatchObject({ label: 'feature-a', main: false })
      const session = sessionSnapshot.byId['s-feature']
      if (session === undefined) throw new Error('missing feature session')
      expect(internals.worktreeForSession(session, checkout, view.workspaceBySession)).toEqual({
        label: 'feature-a',
        main: false,
      })
    },
  )

  it('keeps every repository member and the main action target under the active filter', () => {
    const internals = loadClient().__internals
    const { workspaceSnapshot, sessionSnapshot, repoMap, main } = consolidationSnapshots()
    const state = internals.defaultState()
    const statusMap = new Map([['s-feature', { running: true }]])
    const full = internals.buildView({ workspaceSnapshot, sessionSnapshot, repoMap, state })
    const active = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      repoMap,
      statusMap,
      state: { ...state, activeOnly: true },
    })
    const original = project(full, main)
    const filtered = project(active, main)
    expect(filtered.sessions.map((entry) => entry.id)).toEqual(['s-feature'])
    expect(filtered.workspaceId).toBe(original.workspaceId)
    expect(filtered.workspaceIds).toEqual(original.workspaceIds)
    expect(filtered.memberPaths).toEqual(original.memberPaths)
    expect(
      filtered.worktrees.map(({ workspaceId, path, label, main }) => ({
        workspaceId,
        path,
        label,
        main,
      })),
    ).toEqual(
      original.worktrees.map(({ workspaceId, path, label, main }) => ({
        workspaceId,
        path,
        label,
        main,
      })),
    )
    expect(active.counts.projects).toBe(1)
  })

  it('applies a group assignment made on a worktree path to the whole project', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot, repoMap, main, feature } = consolidationSnapshots()
    let state = internals.createGroup(internals.defaultState(), 'g-repo', 'Repo work')
    state = internals.assignProject(state, feature, 'g-repo')

    const view = internals.buildView({ workspaceSnapshot, sessionSnapshot, repoMap, state })
    expect(view.groups[0]?.projects.map((entry) => entry.key)).toEqual([main])
    expect(project(view, main).groupId).toBe('g-repo')

    const moved = internals.moveProjectInOrder(
      state,
      main,
      'g-repo',
      [],
      null,
      'after',
      project(view, main).memberPaths,
    )
    expect(moved.assignments[main]).toBe('g-repo')
    expect(moved.assignments[feature]).toBeUndefined()
  })

  it('falls back to Orca workspace folders when the host resolver is unavailable', () => {
    const client = loadClient()
    const internals = client.__internals
    const base = '/Users/me/orca/workspaces/msinsight'
    const first = `${base}/2.0-review`
    const second = `${base}/rebase-2.0`
    const workspaceSnapshot: WorkspaceSnapshot = {
      items: [
        workspace('w-first', first, ['s-first']),
        workspace('w-second', second, ['s-second']),
      ],
      archivedSessionIds: [],
      pinnedSessionIds: [],
      phase: 'ready',
      state: 'idle',
      error: null,
    }
    const sessionSnapshot: SessionSnapshot = {
      ids: ['s-first', 's-second'],
      byId: {
        's-first': summary('s-first', 'First', NOW - 1000, first),
        's-second': summary('s-second', 'Second', NOW - 500, second),
      },
    }
    const view = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      state: internals.defaultState(),
    })

    expect(view.projects).toHaveLength(1)
    expect(view.projects[0]?.key).toBe(`orca:${base}`)
    expect(view.projects[0]?.title).toBe('msinsight')
    expect(view.projects[0]?.worktrees.map((entry) => entry.label)).toEqual([
      '2.0-review',
      'rebase-2.0',
    ])

    const firstWorkspace = workspaceSnapshot.items[0]
    const firstSession = sessionSnapshot.byId['s-first']
    if (firstWorkspace === undefined || firstSession === undefined) {
      throw new Error('first Orca workspace fixture missing')
    }
    const lone = internals.buildView({
      workspaceSnapshot: { ...workspaceSnapshot, items: [firstWorkspace] },
      sessionSnapshot: { ids: ['s-first'], byId: { 's-first': firstSession } },
      state: internals.defaultState(),
    })
    expect(lone.projects[0]?.title).toBe('msinsight')
  })

  it('applies a custom project name and persists it safely', () => {
    const client = loadClient()
    const internals = client.__internals
    const { workspaceSnapshot, sessionSnapshot, repoMap, main } = consolidationSnapshots()
    const renamed = internals.renameProject(internals.defaultState(), main, '  Platform  ')
    const view = internals.buildView({
      workspaceSnapshot,
      sessionSnapshot,
      repoMap,
      state: renamed,
    })
    expect(project(view, main).title).toBe('Platform')

    const sanitized = internals.sanitizeState({
      version: 1,
      projectNames: { [main]: '  Platform  ', '/projects/two': 42, '/empty': '   ' },
    })
    expect(sanitized.projectNames).toEqual({ [main]: 'Platform' })
  })

  it('explains ancestor paths without treating a sibling prefix as a child', () => {
    const client = loadClient()
    const internals = client.__internals
    expect(internals.isAncestor('/projects', '/projects/one')).toBe(true)
    expect(internals.isAncestor('/projects/one', '/projects/one')).toBe(false)
    expect(internals.isAncestor('/projects/one', '/projects/one-extra')).toBe(false)
    expect(internals.normalizePath('/projects/one/')).toBe('/projects/one')
    expect(internals.normalizePath('C:\\projects\\one\\')).toBe('C:/projects/one')
  })
})

describe('repository resolution', () => {
  async function withFixture(run: (base: string) => Promise<void>): Promise<void> {
    const temporary = await realpath(tmpdir())
    const base = await realpath(await mkdtemp(join(temporary, 'orca-repo-')))
    try {
      await run(base)
    } finally {
      expect(dirname(base)).toBe(temporary)
      expect(basename(base)).toMatch(/^orca-repo-/u)
      expect(await realpath(base)).toBe(base)
      await rm(base, { recursive: true, force: true })
    }
  }

  async function linkedCheckout(main: string, checkout: string): Promise<string> {
    const adminDir = join(main, '.git', 'worktrees', basename(checkout))
    await mkdir(adminDir, { recursive: true })
    await mkdir(checkout, { recursive: true })
    await writeFile(join(adminDir, 'commondir'), '../..\n')
    await writeFile(join(adminDir, 'HEAD'), `ref: refs/heads/${basename(checkout)}\n`)
    await writeFile(join(adminDir, 'gitdir'), `${join(checkout, '.git')}\n`)
    await writeFile(join(checkout, '.git'), `gitdir: ${adminDir}\n`)
    return adminDir
  }

  it.each([
    'ordinary directory',
    'another repository',
    'malformed marker',
    'foreign linked checkout',
  ])('does not discover a deleted checkout reused by %s', async (replacement) => {
    await withFixture(async (base) => {
      const main = join(base, 'repo')
      const valid = join(base, 'valid')
      const reused = join(base, 'reused')
      await linkedCheckout(main, valid)
      await linkedCheckout(main, reused)

      expect(dirname(reused)).toBe(base)
      expect(await realpath(reused)).toBe(reused)
      await rm(reused, { recursive: true })
      await mkdir(reused)
      if (replacement === 'another repository') {
        await mkdir(join(reused, '.git'))
        await writeFile(join(reused, '.git', 'HEAD'), 'ref: refs/heads/other\n')
      } else if (replacement === 'malformed marker') {
        await writeFile(join(reused, '.git'), 'not a gitdir pointer\n')
      } else if (replacement === 'foreign linked checkout') {
        await linkedCheckout(join(base, 'other-repo'), reused)
      }

      const [repository] = await resolveRepositories([main])
      expect(repository?.worktrees.map((entry) => entry.path)).toEqual([main, valid])
      expect(repository?.worktrees.find((entry) => entry.path === valid)).toMatchObject({
        label: 'valid',
        branch: 'valid',
        main: false,
      })
    })
  })

  it.each(['relative', 'symlink'])(
    'discovers a valid linked checkout with %s Git pointers',
    async (kind) => {
      await withFixture(async (base) => {
        const main = join(base, 'repo')
        const checkout = join(base, 'valid')
        const adminDir = await linkedCheckout(main, checkout)
        if (kind === 'relative') {
          await writeFile(
            join(adminDir, 'gitdir'),
            `${relative(adminDir, join(checkout, '.git'))}\n`,
          )
          await writeFile(join(checkout, '.git'), `gitdir: ${relative(checkout, adminDir)}\n`)
        } else {
          const mainAlias = join(base, 'repo-alias')
          const checkoutAlias = join(base, 'checkout-alias')
          await symlink(main, mainAlias, 'dir')
          await symlink(checkout, checkoutAlias, 'dir')
          await writeFile(join(adminDir, 'gitdir'), `${join(checkoutAlias, '.git')}\n`)
          await writeFile(
            join(checkout, '.git'),
            `gitdir: ${join(mainAlias, '.git', 'worktrees', 'valid')}\n`,
          )
        }

        const [repository] = await resolveRepositories([main])
        expect(repository?.worktrees.map((entry) => entry.path)).toEqual([main, checkout])
        expect(repository?.worktrees[1]).toMatchObject({ branch: 'valid', main: false })
      })
    },
  )

  it('maps a main checkout and linked worktrees to one repository', async () => {
    const base = await realpath(await mkdtemp(join(tmpdir(), 'orca-repo-')))
    try {
      const main = join(base, 'repo')
      const git = join(main, '.git')
      await mkdir(join(git, 'worktrees', 'feature-a'), { recursive: true })
      await writeFile(join(git, 'worktrees', 'feature-a', 'commondir'), '../..\n')

      const linked = join(main, '.worktrees', 'feature-a')
      await mkdir(linked, { recursive: true })
      await writeFile(join(linked, '.git'), `gitdir: ${join(git, 'worktrees', 'feature-a')}\n`)
      await writeFile(join(git, 'worktrees', 'feature-a', 'gitdir'), `${join(linked, '.git')}\n`)

      const orca = join(base, 'orca', 'workspaces', 'msinsight', '2.0-review')
      await mkdir(join(git, 'worktrees', '2.0-review'), { recursive: true })
      await writeFile(join(git, 'worktrees', '2.0-review', 'commondir'), '../..\n')
      await mkdir(orca, { recursive: true })
      await writeFile(join(orca, '.git'), `gitdir: ${join(git, 'worktrees', '2.0-review')}\n`)
      await writeFile(join(git, 'worktrees', '2.0-review', 'gitdir'), `${join(orca, '.git')}\n`)

      const plain = join(base, 'plain')
      await mkdir(plain)

      const identities = await resolveRepositories([main, linked, orca, plain])
      expect(identities.find((entry) => entry.path === main)).toMatchObject({
        key: main,
        root: main,
        title: 'repo',
        main: true,
        worktree: 'main',
      })
      expect(identities.find((entry) => entry.path === linked)).toMatchObject({
        key: main,
        root: main,
        main: false,
        worktree: 'feature-a',
      })
      expect(identities.find((entry) => entry.path === orca)).toMatchObject({
        key: main,
        root: main,
        main: false,
        worktree: '2.0-review',
      })
      expect(identities.find((entry) => entry.path === plain)).toBeUndefined()

      const mainIdentity = identities.find((entry) => entry.path === main)
      expect(mainIdentity?.worktrees.map((entry) => entry.label)).toEqual(
        expect.arrayContaining(['main', 'feature-a', '2.0-review']),
      )
      expect(mainIdentity?.worktrees.find((entry) => entry.label === 'feature-a')).toMatchObject({
        path: linked,
        main: false,
      })
      expect(mainIdentity?.worktrees.find((entry) => entry.label === '2.0-review')).toMatchObject({
        path: orca,
        main: false,
      })
    } finally {
      await rm(base, { recursive: true, force: true })
    }
  })
})

describe('repository fetch route', () => {
  it('registers one authenticated route and validates its payload', async () => {
    const routes: Array<{
      path: string
      fetch: (request: Request) => Promise<Response>
    }> = []
    const ctx = {
      inject(_deps: string[], callback: (scope: unknown) => void) {
        callback({
          get: () => ({
            fetch: {
              register(route: { path: string; fetch: (request: Request) => Promise<Response> }) {
                routes.push(route)
                return async () => undefined
              },
            },
          }),
        })
      },
    }
    apply(ctx as never)

    expect(routes).toHaveLength(1)
    expect(routes[0]?.path).toBe(REPOSITORY_ROUTE)

    const invalid = await routes[0]?.fetch(
      new Request('http://local/api/orca-projects/resolve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{',
      }),
    )
    expect(invalid?.status).toBe(400)

    const malformed = await routes[0]?.fetch(
      new Request('http://local/api/orca-projects/resolve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ paths: [42] }),
      }),
    )
    expect(malformed?.status).toBe(400)

    const empty = await routes[0]?.fetch(
      new Request('http://local/api/orca-projects/resolve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ paths: [] }),
      }),
    )
    expect(empty?.status).toBe(200)
    expect(await empty?.json()).toEqual({ repositories: [] })
  })
})

describe('display metadata', () => {
  it('ships the Chinese detail document named by the zh locale', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    const zh = JSON.parse(readFileSync(new URL('../locale/zh.json', import.meta.url), 'utf8'))
    expect(zh.meta.description).toContain('worktree')
    expect(zh.meta.detail).toBe('README.zh.md')
    expect(manifest.files).toContain('README.zh.md')
    expect(existsSync(new URL('../README.zh.md', import.meta.url))).toBe(true)
  })
})
