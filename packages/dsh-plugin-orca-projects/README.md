# @codeasier/dsh-plugin-orca-projects

An Orca-like project sidebar for the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
(`dsh`) Web and Desktop client. It adds a fourth **Orca-like** grouping mode to
the sidebar view options: projects are the top-level rows, a pinned session
shelf sits above them, projects can be moved into custom groups, and a Git
repository's main checkout plus its linked worktrees collapse into one project.

This is a community plugin for
[codeasier/dsh-plugins](https://github.com/codeasier/dsh-plugins). It ships a
bundle patch, localized display metadata, an original icon, and an
[`engines.dsh`](https://github.com/codeasier/dsh-plugins/blob/main/docs/manifest-reference.md#compatibility)
compatibility range, so it installs, updates, and is versioned independently of
every other plugin in this repository.

## What it does

Open the sidebar view options (the sliders button next to **项目**), choose
**Orca-like**, then use its submenu to choose a layout. **Native Flow** is the
default for existing and new installations.

- **Three Orca layouts.** **Native Flow** keeps the project tree, custom groups,
  and global pinned shelf in a transparent, native-style list. **Project
  Switcher** focuses on one project at a time, follows the current session's
  project, and provides Sessions, Pinned, and Worktrees tabs. **Attention
  Queue** organizes every visible session into mutually exclusive Needs input,
  Running, and Recent sections, with global All / Running / Needs input filters.
  The layout choice and the last selected switcher project persist locally;
  external current-session changes follow the project only while Project
  Switcher is active. Attention Queue renders the first 40 recent sessions and
  reveals additional batches on demand.
- **Project-first grouping.** The sidebar lists projects (Git repositories),
  not directory levels. The main checkout and every linked worktree, including
  Orca's `~/orca/workspaces/<project>/<name>` layout and nested
  `.worktrees/<name>` directories, appear under one project row. A layers badge
  shows how many worktrees feed that project, and the project menu can start a
  session in any one of them. The Host also discovers worktrees from
  `.git/worktrees` even when DSH has no workspace for them; starting a session
  in one registers its directory. A project's `...` menu also renames the
  project label locally and deletes every workspace registration that belongs
  to it.
- **Pinned sessions.** Pin a session from its hover pin button or its `...` menu.
  In Native Flow it moves into the **已置顶** group at the very top. Under its
  project the same session stays in place with a **置顶** badge. Opening a pinned
  session does not expand its project; use the pinned row's `...` menu →
  **在项目中显示** to expand the project and scroll to the original row. The
  shelf expands to its full content height and follows the outer sidebar
  scroller, without a nested scrollbar. Project Switcher instead filters pinned
  sessions inside the selected project, while Attention Queue keeps them in
  their activity section with a pin marker. Unpinning restores an ordinary row.
- **Compact native rows.** Project, group, and pinned containers are transparent
  rather than raised cards. Current rows use DSH's neutral interactive hover
  fill; only the current project's folder uses the business accent. Cross-project
  sessions use two lines: a title with relative time, then plain worktree and
  project metadata without pill backgrounds. Rows without metadata collapse to
  one line, and hover actions replace trailing metadata instead of adding a
  floating toolbar. Pinned references keep readable text; archived rows use the
  theme's caption color rather than reducing the opacity of the whole row.
- **Worktree labels.** Session chips use the Host-resolved checkout identity,
  including worktrees in arbitrary directories. Ordinary subdirectories inherit
  their checkout's label. Without a resolved identity, the client recognizes
  paths such as `.worktrees/feature-a` or Orca's `workspaces/<project>/2.0-review`.
  Cross-project, pinned, and flat cards always show the label; project cards
  show a named worktree when it is not already the project title, and omit the
  implicit `main`. Unlike a path-only heuristic, the Host half reads the
  workspace root's `.git` file and its `commondir` pointer, so a worktree in an
  arbitrary directory still joins the repository it belongs to.
- **Live status and active filter.** Running sessions show an animated yellow
  spinner, waiting-for-user interactions an amber dot, finished-but-unviewed
  completions a green dot, and inactive sessions a gray dot. In Orca-like mode,
  View options → **仅活跃会话** hides every non-active session and project; the
  resulting empty state offers **查看全部会话** to switch the filter off. Waiting
  takes precedence over running. Filtering never changes a visible project's
  worktree membership, main workspace, or action targets. Status glyphs expose
  localized labels and tooltips; disclosure controls expose `aria-expanded`, and
  the current session exposes `aria-current` for keyboard and assistive-technology
  navigation.
- **Appearance.** Open the avatar menu → **Settings** → **Orca-like** for a
  dedicated appearance page. It provides all three layouts, the host system
  font, the DSH code-font stack, and `JetBrains Mono`, plus any integer title size
  from 10 to 18px with a slider and numeric input, a live preview, and **Reset
  appearance**. The sidebar's view menu
  no longer duplicates font controls. The settings page and sidebar subscribe
  to the same persisted state, so changes in either place update the other
  immediately. Monospace at 10px remains the default; these preferences affect
  only this plugin, not Harness's global font settings. Legacy Small/Medium/Large
  values migrate to 10/11/12px, while title line height and row density scale
  through 18px.
- **Custom groups.** Use a project's `...` menu → **移动到分组** to create a group
  or move the project into one. You can also drag a project onto a group. Group
  headers can be renamed, deleted, and used to add projects; deleting a group
  returns its projects to **未分组**.
- **The other grouping modes remain available** in the same menu: **按工作区**,
  **按工作区树**, **单列表**, plus **Orca-like**. Sort by recent updates or manual
  order; filter archived sessions; search project and session titles. Orca-like
  sorting and dragging work before any custom group is created. Sessions outside
  registered workspaces remain accessible in grouped and workspace-tree views.
  In the **Unassigned sessions** section they are grouped by workspace (or by
  `cwd` when no workspace matches). Rows inside a group show only their checkout
  label because the group already names the workspace. A pinned row stays in
  its group, grayed with an **已置顶** badge and its project chip, and also
  appears in the pinned shelf — the same treatment as pinned sessions under a
  registered project.
- **External session migration.** In Orca-like mode, **Migrate unassigned
  sessions…** matches those sessions to projects by `cwd` (longest project or
  worktree path) and previews the matched and unmatched counts. It writes only a
  browser-local `sessionId → projectId` mapping; DSH workspaces, `sessionIds`,
  and session ownership stay unchanged. **Undo session migration** clears the
  mapping.
- **Session actions** include pin/unpin, archive/unarchive, open, **rename**, and
  copy the Session ID. Renaming asks the Host first, which writes the durable
  session title shared with every client; when the Host refuses because another
  write handle owns the session, the sidebar keeps the new title locally and
  offers **Restore the Host title** in the same menu. Project actions include a
  new session (per worktree), open the main workspace, rename the project label,
  delete the project, and move it to a group.
- **Persistence.** Custom groups, assignments, manual project/session order,
  local session titles (only when the Host refused a rename),
  external session-to-project mappings, collapse state, and view options are
  saved in the browser's `localStorage`
  under `dsh.orca-projects.v1` for the current DSH origin. Pins and archived
  state are Host-owned and shared with every sidebar surface.

### How it fits

DSH exposes the sidebar's browsing region as a replaceable slot but has no
public "add a grouping mode" hook. The plugin therefore registers an alternative
occupant of `sidebar.workspaces` at priority `-1`, shadowing the shipped browser,
and re-creates the view-options menu with the extra mode. If this plugin crashes,
the slot renderer falls back to the shipped browser. The shipped browser's
per-row extension slots are not rendered by this sidebar in this version.
Appearance preferences also register a dedicated `settings.section` and icon in
the avatar-owned Settings panel rather than adding rows to the global Appearance
section. The plugin observes the shipped browser's injected shortcut source, so DSH's
`session.search` command opens and focuses this search field without replacing
its default or user-configured key bindings.

The browser cannot read `.git` directly. A small Host half registers one
authenticated fetch route, `/api/orca-projects/resolve`, through the existing
Connection service. It resolves each registered workspace path by reading
`.git` and `commondir` with Node's filesystem APIs, then returns the canonical
main-checkout path, title, and worktree name. The browser groups workspaces by
that key. The browser uses a document-relative URL so subpath deployments keep
DSH's mount prefix. The Host distinguishes confirmed non-repositories from
missing paths and resolution errors: existing non-Git directories stay separate,
while missing paths, errors, and an unavailable route retain the path-based
fallback for nested `.worktrees` directories and Orca workspace folders.

The migration tool is another overlay: it keeps `sessionId → projectId` in
`localStorage`, so an unassigned session can appear under a project without
being attached to that project's DSH workspace. Other clients and DSH's
workspace registry keep their original state.

## Install

### DeepSeek Harness CLI

```sh
dsh plugin --profile web add @codeasier/dsh-plugin-orca-projects
```

Restart the app when the profile does not run with HMR.

### DeepSeek Harness Desktop

Open **Plugins** in the Desktop window and install
`@codeasier/dsh-plugin-orca-projects`, or use the command runtime bundled with
the app. The npm `dsh` CLI cannot manage the Electron-owned `desktop` profile.
See [Install on Desktop](https://github.com/codeasier/dsh-plugins/blob/main/docs/install/desktop.md).

### From this checkout

```sh
pnpm install && pnpm build
pnpm install:local dsh-plugin-orca-projects --profile web
```

## Configuration

The plugin has no Host `Config` schema and no tool. Its user state is
client-local:

| Storage | Key | Contents |
|---|---|---|
| `localStorage` | `dsh.orca-projects.v1` | Grouping mode, Orca layout, switcher project, sort/filter, custom groups, project assignments, project names, external session mappings, project and session order, collapse state |

Pins and archived sessions are not stored here; they live in the workspace
controller and apply to every sidebar surface.

Disable the bundle row in the profile's `cordis.patch.yml` to return to the
shipped sidebar:

```yaml
- id: orca-projects
  name: '@codeasier/dsh-plugin-orca-projects'
  disabled: true
```

## Compatibility

| Plugin | DeepSeek Harness | Node.js |
|---|---|---|
| `0.4.x` | `>=0.2.2-rc.1 <0.4.0` | `>=22.18.0` |

The plugin has a Web client half plus a small Host half that resolves repository
identity. DeepSeek Harness Desktop serves the same Web client and Host services,
so a Desktop window gets the same sidebar. DSH 0.2.2-rc.2 moved the Session
status table into the nested `uiSession.sessionStatus` service, so the client
reads that service and keeps a guarded fallback for earlier releases. Verified
in the Web client at DSH 0.2.2-rc.5 and 0.3.0-rc.1; see
[Verification](#verification).

## Verification

- DSH 0.3.0-rc.1 compatibility was exercised in a scratch Web profile served by
  the Desktop runtime: the Orca sidebar replaced the shipped list with project,
  pinned, group, and status-dot rows, the Orca-like Settings section opened with
  its layout choices and the 10–18px size controls, a layout switch and an 18px
  size applied live, and **Reset appearance** returned the sidebar to monospace
  10px. The same build still rendered on DSH 0.2.2-rc.5.
- The three Orca layouts were exercised in a scratch Web profile with real
  workspaces and sessions in light and dark themes. The Orca submenu supported
  pointer and Arrow Left/Right/Escape navigation with focus return. Project
  Switcher preserved a manually selected project across reload and listed its
  pinned sessions and worktrees. Attention Queue started with 40 of 580 recent
  sessions, revealed 40 per batch with the remaining count, kept filters sticky,
  and exposed empty Running / Needs input states. Session IDs were not duplicated
  across activity sections, and repeat layout switches produced no Orca runtime
  errors (the copied profile's unrelated account request returned 403).
- The avatar-owned **Settings → Orca-like** page was verified in the same kind of
  scratch profile in light and dark themes. Layout, JetBrains Mono, and 12px
  changes updated the covered sidebar immediately and survived reload; changing
  layout from the sidebar also updated the selected card in Settings. Reset
  restored Native Flow, the DSH code font, and 10px, and the sidebar view menu
  no longer contained font or size entries.
- `pnpm check` passes (lint, typecheck, tests, build, conventions, docs, packs).
- The client bundle registers the loader id, locale namespace, and
  `sidebar.workspaces` occupant; behavior tests cover the grouping model,
  pin-shelf duplication, custom-group move/delete, archived filters, blank
  sessions, search, manual order, persisted-state sanitization, worktree
  consolidation, group assignment through a member path, the path-based
  fallback, and project names. `src/repo.ts` is tested against temporary main
  checkouts and linked worktrees, including an Orca-style path.
- Review-follow-up regressions cover simultaneous running/waiting status, loose
  sessions in grouped/tree views, sorting/dragging without groups, stable active
  project membership, resolved checkout labels in all modes, explicit negative
  repository probes, subpath URLs, the shipped search-command bridge with the
  real slot-entry shape, and stale worktree records with missing or foreign
  checkout backlinks. These use server-rendered markup and fake service/shortcut
  sources; the final build was also reinstalled in a scratch Web profile to
  check the results in a real page. Expansion, current-session, and live-status
  accessibility semantics have server-rendered regressions.
- The visual refinement was rendered at a 264px sidebar width in light and dark
  themes with 22 projects and seven pinned sessions. The shelf expanded fully
  without a nested scrollbar, project and session titles used 10px text, ordinary
  loose-session rows showed no redundant project chip,
  project/group/session nesting stayed within the narrow column, and no slot
  errors appeared. Hover actions, keyboard disclosure with Enter, search and
  Escape, current-project/current-session markers, and loose workspace groups
  were exercised in the page.
- Earlier manual checks in a scratch Web profile at DSH 0.2.2-rc.1: Orca-like mode in the
  view-options menu; project expansion; pin → shelf and gray project row; unpin
  → restored row; create/rename/delete group; move project by menu and by drag;
  reload persistence; search; archive/unarchive; flat, workspace, and tree modes;
  light and dark themes; sidebar collapse/expand. Also checked: a pinned row
  opens without expanding its project, **在项目中显示** expands and scrolls to
  the original row, worktree badges resolve to `main`, `v0.16.1-patch`, and
  `2.0-review`, and the type scale matches the shipped sidebar's 14px project
  and session titles.
- Worktree consolidation was rendered with the real registered workspaces in a
  scratch profile: the `msinsight` main checkout and its four Orca worktrees
  formed one project with a `5` worktree badge, and `dsh-TUI` plus its four
  `.worktrees` entries formed another with a `5` badge. The `dsh-plugins`
  project had only its main workspace registered; the Host found its three
  additional `.git/worktrees` checkouts and the row showed a `4` badge with all
  four choices in the project menu, without creating workspaces just to list
  them. Sessions outside every registered workspace appeared in a separate,
  collapsed **Unassigned sessions** section, not as an unassignable project;
  expanding it showed 18 collapsible workspace groups (for example
  `cc-workspace` with 58 sessions) rather than one flat list, and expanding a
  group showed its checkout label with the project chip omitted; pinning one
  kept it in the group, grayed with an **已置顶** badge and its project chip, and
  added it to the pinned shelf. The migration dialog
  detected 183 of those 193 sessions across 10 projects, applied the external
  mapping (leaving 10 unmatched), and the Undo action restored all 193. The
  project menu listed
  each worktree, renaming the project label persisted, and moving the project
  into a custom group kept it as one row. The two stale `.worktrees` entries
  whose directories no longer exist still grouped through the fallback.
- The Desktop window was not driven separately in this checkout; it uses the
  same client artifact. Installing into the Electron-owned `desktop` profile is
  a separate user action.

## Limitations

- The plugin shadows the shipped workspace browser. The shipped browser's
  session-row action extension slot (`sidebar.workspaces.session.row.action`)
  and its hover cards are not rendered here.
- Search is local to the loaded session summaries (title, project path, and
  working directory). It does not query message content on the Host.
- Custom groups are browser-local and do not sync across devices or profiles.
- Worktree identity is read from a `.git` entry at the workspace root; the Host
  does not scan parent directories. A workspace without its own `.git` entry
  stays a separate project, and a submodule is not merged into its enclosing
  repository. Discovery of unregistered checkouts reads `.git/worktrees`; a
  checkout is listed only while its directory exists and its `.git` file points
  back to the same worktree record. Stale records are omitted even when their
  old path has been reused by an ordinary directory or another repository. If the
  Host route is unavailable, only the path patterns `.worktrees/`,
  `.worktree/`, `worktrees/`, and Orca's `workspaces/<project>/<worktree>`
  consolidate.
- Worktree consolidation and the external session migration apply to Orca-like
  mode. The workspace and workspace-tree modes intentionally keep DSH's
  directory-based grouping and ignore the migration mapping.
- The migration tool matches by `cwd` and only covers currently visible
  sessions; it is a browser-local overlay, not a change to DSH's
  `workspace.sessionIds`. It cannot attach an arbitrary session to a workspace
  whose path differs from the session's `cwd`.
- Deleting a consolidated project removes every workspace registration that
  belongs to it; files and sessions are kept. There is no per-worktree removal
  action in this version.
- Green marks a finished-but-unviewed completion; an idle session whose
  completion was already viewed returns to gray. **Active** for the filter means
  running or waiting for a user interaction, not merely completed.
- Adding a project requires a working `ctx.uiWorkspace.pickDirectory()`. A
  remote browser without the host directory picker cannot add projects.
- Session rename is supported through the Host with the local-title fallback
  described above. This version does not offer session fork or delete; use the
  conversation surface or re-enable the shipped sidebar for those actions.

## Develop

```sh
pnpm --filter @codeasier/dsh-plugin-orca-projects build
pnpm --filter @codeasier/dsh-plugin-orca-projects test
pnpm --filter @codeasier/dsh-plugin-orca-projects typecheck
```

Read [Plugin anatomy](https://github.com/codeasier/dsh-plugins/blob/main/docs/plugin-anatomy.md)
and [Client UI](https://github.com/codeasier/dsh-plugins/blob/main/docs/client-ui.md)
before extending the plugin. `client.js` is hand-written loader code; keep the
loader factory self-contained and run `node --check client.js` after editing it.

## License

MIT
