# Plugins

Every plugin is an independent npm package. Install one, several, or none; each
has its own version, changelog, compatibility range, and release.

<!-- plugins:start -->
| Plugin | What it adds | Version |
|---|---|---|
| [`@codeasier/dsh-plugin-hello`](../packages/dsh-plugin-hello) | A minimal, production-shaped DeepSeek Harness plugin: one configurable tool, display metadata, and independent release wiring. | `0.1.0` |
| [`@codeasier/dsh-plugin-maple-story-theme`](../packages/dsh-plugin-maple-story-theme) | A Maple Story theme for the DSH Web client: eleven scene presets, a window-wide backdrop behind glass panels, colors that follow the picture, status bars and companions on the composer. | `0.1.11` |
| [`@codeasier/dsh-plugin-orca-projects`](../packages/dsh-plugin-orca-projects) | Orca-like project sidebar for the DSH Web and Desktop client: repository-aware worktree grouping, custom project groups, and a pinned session shelf. | `0.4.1` |
| [`@codeasier/dsh-plugin-web-providers`](../packages/dsh-plugin-web-providers) | Configure any number of web search and web fetch vendors once, then switch the active one from Settings. | `0.2.1` |
<!-- plugins:end -->

## Install

```sh
dsh plugin --profile web add <package>
```

Desktop users install through the **Plugins** page or the command runtime
bundled with the app. See [Install on DSH CLI](install/dsh.md) and
[Install on Desktop](install/desktop.md).

## Adding a plugin

```sh
pnpm new my-plugin --description "What a user gains from this plugin."
```

The generator updates this page, `README.md`, and `README.zh.md`. The Chinese
catalog uses each plugin's `locale/zh.json` description. Do not edit the
generated tables by hand; run `pnpm sync:registry`.

## Package kinds

| Kind | Example | Purpose |
|---|---|---|
| Plugin bundle | `@codeasier/dsh-plugin-hello` | Installs into a profile, inserts Loader rows. |
| Shared library | `@codeasier/dsh-plugin-kit` | Compiled into plugins; never installed as a bundle. |

The shared library does not appear in the catalog above because it adds no
capability on its own; tsdown inlines it into every plugin that imports it. Its
API is documented in its [README](../packages/plugin-kit/README.md).

`hello` and `kit` are reference packages. They are published once at `0.1.0` to
validate the release pipeline and are listed in `.changeset/config.json`
`ignore`, so they do not receive future versions. Add a real plugin beside them
when one exists.
