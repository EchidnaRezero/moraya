# Typst Viewer

Windows에서 Markdown과 Typst를 읽고 원문을 수정하는 [Moraya](https://github.com/zouwei/moraya/tree/v0.45.23) 파생판입니다. `viewer` 브랜치에는 문서 기능만 남겼습니다. 원본의 라이선스는 [Apache-2.0](LICENSE)입니다.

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
| 보기 / 분할 / 편집 | Ctrl+1 / Ctrl+2 / Ctrl+3 |
| 저장 / 다른 이름으로 저장 | Ctrl+S / Ctrl+Shift+S |

## 미리보기

- Markdown은 표, 코드 강조, KaTeX 수식과 Mermaid 다이어그램을 표시합니다. 다이어그램을 클릭하면 확대할 수 있습니다. 이미지는 문서 폴더 안의 상대 경로를 사용합니다.
- Typst는 문서 폴더를 기준으로 컴파일한 페이지별 SVG를 표시합니다. 어두운 종이에서는 색상이 달라집니다. 원래 색을 확인하려면 **원본 색상**을 선택하세요. 외부 패키지가 필요한 문서라면 Typst CLI가 패키지를 내려받을 수 있습니다.
- UTF-8 문서를 지원합니다. 변경 사항은 직접 저장하세요. 파일을 연 뒤 외부에서 내용이 바뀌면 다른 이름으로 저장할 수 있습니다.

## 원본 업데이트

`main`은 원본 비교용입니다. `git fetch upstream`으로 변경 내역을 확인하고 필요한 보안 수정 사항을 `viewer`에 반영합니다. 원본 업데이트는 자동으로 배포되지 않습니다.
