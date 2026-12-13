# Typst Viewer

## Branches

Keep local `main` tracking `upstream/main`. Develop on `viewer` and publish it to `origin/viewer`. Review upstream security fixes with `git fetch upstream` and `git log main..upstream/main` before updating main. Port relevant fixes to viewer, then check the command list and permissions.

## Local environment

Develop, run and test on Windows 11 x64 (build 26300) with WebView2, Visual Studio 2022 C++ tools, Rust 1.100.1 (MSVC), Cargo 1.100.1, Node.js 24.14.1, pnpm 10.33.2 and Typst CLI 0.15.1 on PATH. The project locks Tauri 2.10.3 and Svelte 5.49.1.

## Build and verify

Run in the repository root using cmd.

```cmd
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm build
pnpm test
cargo test --locked --release -j 2 --manifest-path src-tauri\Cargo.toml
cargo build --locked --release -j 2 --manifest-path src-tauri\Cargo.toml
```

Browser tests use the Playwright Chromium headless shell. The desktop executable is `src-tauri\target\release\typst_viewer.exe`. Open a Markdown file outside the home folder, verify math, tables and Mermaid, then open a multipage Typst file and check relative includes. Use disposable copies to verify UTF-8 save, cancellation and external edit conflicts.

## Local deployment

For an authorized release, commit the intended changes on `viewer`, then run `deploy.cmd` from the repository root. This runs the locked builds and tests, pushes only the tested commit to `origin/viewer` over Windows OpenSSH, verifies the remote commit and updates both the installed and local copies. Keep the deployment host and login pinned in local Git configuration using `viewer.sshHost` and `viewer.githubLogin`. Check the SSH push skill before publishing.

An open viewer keeps its current document until the user closes it. Verify the installed hash after deployment. If Windows locks the executable, use the pending update log in `local` to check completion. Run `deploy.cmd rollback` to restore the previous executable locally. After successful staging, clean generated build caches while preserving local samples and the backup.
