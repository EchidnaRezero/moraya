# Typst Viewer v1.0.0

[GitHub Releases](https://github.com/EchidnaRezero/moraya/releases)에서 Windows x64 실행 파일과 SHA-256 검증값을 받을 수 있습니다. 실행 파일은 코드 서명 없이 배포합니다.

Windows에서 Markdown과 Typst를 읽고 원문을 수정하는 [Moraya](https://github.com/zouwei/moraya/tree/v0.45.23) 파생판입니다. `viewer` 브랜치에는 문서 기능만 남겼습니다. 이 브랜치의 결합 저작물에는 [GPL-3.0](LICENSE)을 적용합니다. Moraya 원본의 [Apache-2.0 고지](licenses/Moraya-Apache-2.0.txt)와 [편집 엔진의 라이선스 고지](licenses/moraya-core/LICENSING.md)를 보존합니다.

## 실행

Windows 11과 WebView2가 필요합니다. Typst 문서는 PATH에 있는 `typst.exe`로 처리합니다. 빌드와 테스트는 [개발 환경](AGENTS_KR.md)을 참고하세요.

```cmd
src-tauri\target\release\typst_viewer.exe
src-tauri\target\release\typst_viewer.exe "example.md"
src-tauri\target\release\typst_viewer.exe "example.typ"
```

| 조작 | 단축키 |
| --- | --- |
| 파일 열기 | Ctrl+O |
| 새 Markdown / Typst 문서 | Ctrl+N / Ctrl+Shift+N |
| Markdown 직접 편집 | Ctrl+4 |
| 보기 / 분할 / 원문 | Ctrl+1 / Ctrl+2 / Ctrl+3 |
| 연결된 문서 열기 | 직접 편집에서 Ctrl+클릭, 보기·분할 미리보기에서 클릭 |
| 이전 문서 | Alt+← |
| 저장 / 다른 이름으로 저장 | Ctrl+S / Ctrl+Shift+S |

## 확대·축소와 본문 폭

`Ctrl`을 누르고 마우스 휠을 위아래로 돌리면 문서 배율이 50~300% 범위에서 바뀝니다. 하단의 `−`와 `+` 또는 `Ctrl` + `−`와 `Ctrl` + `+`도 사용할 수 있습니다. 배율 숫자를 누르거나 `Ctrl+0`을 누르면 100%가 됩니다.

하단의 **본문 폭** 슬라이더로 각 창의 본문 너비를 45~100%로 조절합니다. 오른쪽 숫자를 누르면 100%로 돌아갑니다. 마지막 설정은 앱을 다시 열어도 유지됩니다.

## 로컬 업데이트

새 버전을 준비할 때 `node scripts/version.mjs 1.0.1`처럼 다음 버전 번호를 지정하면 README와 앱의 버전이 함께 바뀝니다. 변경 사항을 `viewer` 브랜치에 커밋한 뒤 저장소 루트에서 `deploy.cmd`를 실행하세요. 테스트와 빌드가 성공하면 해당 커밋과 `viewer-vX.Y.Z` 태그를 포크에 푸시하고 설치된 실행 파일을 교체합니다. GitHub Releases에서 해당 태그를 선택하고 `local/releases` 아래 버전 폴더의 실행 파일과 `SHA256SUMS.txt`를 변경 내역과 함께 게시합니다. 열어 둔 문서를 저장하고 앱을 다시 시작하면 새 버전이 적용됩니다.

`deploy.cmd check`로 사전 점검을 실행하고, `deploy.cmd rollback`으로 이 PC의 실행 파일을 직전 버전으로 되돌릴 수 있습니다.

## 직접 편집

Markdown 문서를 열면 본문을 클릭해 바로 수정할 수 있습니다. 서식 도구에서 제목이나 본문을 선택하고, 글자를 드래그해 굵게 또는 기울임을 적용하세요. Ctrl+Z로 실행을 취소하고 Ctrl+Y로 다시 실행합니다. 읽을 때는 **보기**, 원문과 결과를 함께 확인할 때는 **분할**을 선택하세요.

직접 편집한 문서는 저장할 때 Markdown 표기와 공백이 정리될 수 있습니다. 원문 표기를 유지해야 한다면 **원문**에서 수정하세요. Typst는 원문과 미리보기를 사용합니다.

## 문서 링크

Markdown 링크로 로컬의 `.md`, `.markdown`, `.typ`, `.txt` 문서를 열 수 있습니다. 상대 경로는 현재 파일이 있는 폴더를 기준으로 합니다. 예를 들어 `[주간 기록](../notes/week.md#결과)`를 열면 상위 폴더의 `notes` 안에서 `week.md`를 열고 **결과** 제목으로 이동합니다. 저장하지 않은 변경을 유지하려면 이동 확인 창에서 취소하고 Ctrl+S로 저장하세요.

## 미리보기

- Markdown은 표, 코드 강조, KaTeX 수식과 Mermaid 다이어그램을 표시합니다. 다이어그램을 클릭하면 확대할 수 있습니다. 이미지는 문서 폴더 안의 상대 경로를 사용합니다.
- Typst는 문서 폴더를 기준으로 컴파일한 페이지별 SVG를 표시합니다. 어두운 종이에서는 색상이 달라집니다. 원래 색을 확인하려면 **원본 색상**을 선택하세요. 외부 패키지가 필요한 문서라면 Typst CLI가 패키지를 내려받을 수 있습니다.
- UTF-8 문서를 지원합니다. 변경 사항은 직접 저장하세요. 파일을 연 뒤 외부에서 내용이 바뀌면 다른 이름으로 저장할 수 있습니다.

## 원본 업데이트

`main`은 원본 비교용입니다. `git fetch upstream`으로 변경 내역을 확인하고 필요한 보안 수정 사항을 `viewer`에 반영합니다. 원본 업데이트는 자동으로 배포되지 않습니다.
