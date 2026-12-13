# Typst Viewer

## 브랜치

로컬 `main`이 `upstream/main`을 추적하도록 유지한다. `viewer`에서 개발하고 `origin/viewer`에 푸시한다. `main`을 갱신하기 전에 `git fetch upstream`과 `git log main..upstream/main`으로 원본 저장소의 보안 수정 사항을 검토한다. 필요한 수정 사항을 `viewer`에 반영한 뒤 명령 목록과 권한을 확인한다.

## 로컬 환경

Windows 11 x64(빌드 26300)에서 WebView2, Visual Studio 2022 C++ 도구, Rust 1.100.1(MSVC), Cargo 1.100.1, Node.js 24.14.1, pnpm 10.33.2와 PATH에 등록된 Typst CLI 0.15.1을 사용해 개발, 실행, 테스트한다. 프로젝트의 Tauri 버전은 2.10.3, Svelte 버전은 5.49.1로 고정한다.

## 빌드 및 검증

저장소 루트에서 cmd로 실행한다.

```cmd
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm build
pnpm test
cargo test --locked --release -j 2 --manifest-path src-tauri\Cargo.toml
cargo build --locked --release -j 2 --manifest-path src-tauri\Cargo.toml
```

브라우저 테스트에는 Playwright Chromium headless shell을 사용한다. 데스크톱 실행 파일은 `src-tauri\target\release\typst_viewer.exe`이다. 홈 폴더 밖의 Markdown 파일을 열어 수식, 표, Mermaid가 표시되는지 확인한다. 이어서 여러 쪽으로 된 Typst 파일을 열어 상대 경로로 지정한 파일이 포함되는지 확인한다. UTF-8 저장, 취소, 외부 편집과의 충돌은 일회용 사본으로 검증한다.
