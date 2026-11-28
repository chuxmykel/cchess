# Development: the e2e suite, the pre-commit hook, CI and store builds

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

The e2e suite (`scripts/e2e/run.sh`) brings everything up itself and takes
it down again: cchess-be from `../cchess-be`, seeded with the e2e accounts
and games - in Docker through `../cchess-infra`'s e2e stack, or run directly
with `--backend native` - on port 3100; Metro on 8091; a bot server the
flows start their scripted opponents through (4100); and the device - the
booted iOS Simulator, or the `cchess-e2e` Android emulator. Its ports are
clear of a dev backend (3000) and Metro (8081). Maestro is a separate,
non-npm install (`curl -Ls "https://get.maestro.mobile.dev" | bash`), and
the emulator needs Android's SDK command-line tools - `.maestro/README.md`
has the one-time setup. For driving the app end-to-end on this machine, use
the `run-app-on-device` skill (project specifics: testIDs, navigation path,
known-good example flows, the Android emulator too) together with the
global `ios-simulator-setup` skill (machine gotchas).

There's no typecheck npm script - run `npx tsc --noEmit` directly.
`tsconfig.json` extends `expo/tsconfig.base` with `strict: false`.

A husky pre-commit hook (`.husky/pre-commit`, installed by `npm install`
via the `prepare` script) runs lint-staged - `eslint --fix` + `prettier
--write` on staged files, config under `"lint-staged"` in `package.json` -
then a full `tsc --noEmit`. It switches to the `.nvmrc` Node first when
nvm is installed, since lint-staged/ESLint don't run on this machine's
older default Node. lint-staged is held at 16.x: 17+ needs Node >=
22.22.1, newer than the pinned 22.16.0.

GitHub Actions runs lint and the Jest suite on every push to `main` and
`develop` and on every PR (`.github/workflows/{lint,test}.yml` - Jest as two jobs, iOS's
and Android's, so a failure shows which, under a `Jest` job that passes
when both do). The Maestro e2e suite
(`e2e.yml`), the better part of an hour, runs once a PR is merged to
`develop` and on a PR from `develop` to `main` - not on PRs to `develop` -
on both platforms: Android on Linux in six shards (Docker for
the backend's stack, KVM for the emulator), iOS on macOS in five
(cchess-be run directly, on Postgres 18 - macOS runners have no Docker).
Run by hand from the Actions tab, it takes a platform and the flows to
run, for checking a fix in minutes. Its `E2E` job is the one check for
`main`'s branch protection. It checks out
cchess-be and cchess-infra's `develop`, with the `CCHESS_BE_TOKEN` and
`CCHESS_INFRA_TOKEN` secrets while those repos are private.

- Store builds go through EAS (`eas.json`): `production` and `preview`
  build against `https://api.chux.dev`, and `app.config.js` refuses one
  whose `EXPO_PUBLIC_SERVER_URL` isn't https. The app is `dev.chux.cchess`
  on both stores (permanent once uploaded); iOS's privacy manifest, the
  links that open the app (`api.chux.dev/app/*`) and the permissions
  Android is kept from asking for (the microphone `expo-audio` would add)
  are in `app.json`. The icons are drawn by `node
scripts/generate-icons.js` (the cchess mark - a board's corner, two
  paper squares on vermilion, Paper & Vermilion's - the default color
  theme - as cchess-be's web pages draw it - rendered with
  `rsvg-convert`); the splash is the mark's vermilion in light and dark
  alike - iOS draws it in the device's mode before the app's own
  Appearance setting (mode or color theme) is known, so it follows
  neither on purpose.
- This is an Expo managed-workflow project - no native `ios`/`android`
  directories are checked in. `expo prebuild` would generate them on demand
  if a bare workflow is ever needed.
