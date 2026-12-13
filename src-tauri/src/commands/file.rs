use base64::{engine::general_purpose::STANDARD, Engine};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri_plugin_dialog::DialogExt;

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    path: Option<PathBuf>,
    text: String,
    #[serde(skip)]
    bom: bool,
    #[serde(skip)]
    crlf: bool,
}
pub type Document = Mutex<Note>;

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
fn check(path: &Path) -> Result<(), String> {
    match path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "md" | "markdown" | "typ" | "txt" => Ok(()),
        _ => Err("MD, Markdown, Typst, TXT 파일만 지원합니다.".into()),
    }
}
impl Note {
    pub fn dir(&self) -> Option<PathBuf> {
        self.path.as_ref()?.parent().map(Path::to_owned)
    }
    fn load(path: PathBuf) -> Result<Self, String> {
        check(&path)?;
        let raw = fs::read_to_string(&path).map_err(err)?;
        Ok(Self {
            path: Some(path),
            bom: raw.starts_with('\u{feff}'),
            crlf: raw.contains("\r\n"),
            text: raw
                .strip_prefix('\u{feff}')
                .unwrap_or(&raw)
                .replace("\r\n", "\n"),
        })
    }
    fn store(&mut self, path: PathBuf, text: String) -> Result<(), String> {
        check(&path)?;
        if path.is_symlink() {
            return Err("링크 대신 원본 파일을 선택하세요.".into());
        }
        if self.path.as_ref() == Some(&path) {
            let disk = Self::load(path.clone())?;
            if disk.text != self.text || disk.crlf != self.crlf || disk.bom != self.bom {
                return Err(
                    "다른 프로그램에서 파일이 바뀌었습니다. 다른 이름으로 저장하세요.".into(),
                );
            }
        }
        let mut temp =
            tempfile::NamedTempFile::new_in(path.parent().ok_or("경로 오류")?).map_err(err)?;
        if self.bom {
            temp.write_all(b"\xef\xbb\xbf").map_err(err)?;
        }
        let body = if self.crlf {
            text.replace('\n', "\r\n")
        } else {
            text.clone()
        };
        temp.write_all(body.as_bytes()).map_err(err)?;
        temp.as_file().sync_all().map_err(err)?;
        temp.persist(&path).map_err(err)?;
        self.path = Some(path);
        self.text = text;
        Ok(())
    }
}

fn resolve_document(note: &Note, target: &str) -> Result<PathBuf, String> {
    // Only documents handled by this viewer. Never dispatch to the Windows shell.
    let target = target.replace('/', "\\");
    let local = Path::new(&target);
    let rest = if let Some(std::path::Component::Prefix(prefix)) = local.components().next() {
        if !matches!(prefix.kind(), std::path::Prefix::Disk(_)) || !local.is_absolute() {
            return Err("로컬 드라이브의 문서만 열 수 있습니다.".into());
        }
        &target[2..]
    } else {
        if local.has_root() {
            return Err("드라이브 문자 또는 상대 경로가 필요합니다.".into());
        }
        target.as_str()
    };
    if rest.contains(':') || target.chars().any(char::is_control) {
        return Err("지원하지 않는 링크입니다.".into());
    }
    check(local)?;
    let path = if local.is_absolute() {
        local.to_owned()
    } else {
        note.dir().ok_or("먼저 현재 문서를 저장하세요.")?.join(local)
    };
    let path = std::path::absolute(path).map_err(err)?;
    if !path.is_file() {
        return Err(format!("연결된 문서를 찾지 못했습니다. {}", path.display()));
    }
    Ok(path)
}

#[tauri::command]
pub async fn open_file(
    app: tauri::AppHandle,
    state: tauri::State<'_, Document>,
    startup: bool,
    linked_path: Option<String>,
) -> Result<Option<Note>, String> {
    let path = if let Some(target) = linked_path {
        let doc = state.lock().map_err(err)?;
        Some(resolve_document(&doc, &target)?)
    } else if startup {
        std::env::args_os().nth(1).map(PathBuf::from)
    } else {
        app.dialog()
            .file()
            .add_filter("문서", &["md", "markdown", "typ", "txt"])
            .blocking_pick_file()
            .map(|f| f.into_path().map_err(err))
            .transpose()?
    };
    let Some(p) = path else { return Ok(None) };
    let note = Note::load(std::path::absolute(p).map_err(err)?)?;
    *state.lock().map_err(err)? = note.clone();
    Ok(Some(note))
}
#[tauri::command]
pub async fn save_file(
    app: tauri::AppHandle,
    state: tauri::State<'_, Document>,
    save_as: bool,
    text: String,
    typst: bool,
) -> Result<Option<Note>, String> {
    let current = state.lock().map_err(err)?.path.clone();
    let path = if save_as || current.is_none() {
        let name = current
            .as_ref()
            .and_then(|p| p.file_name()?.to_str())
            .unwrap_or(if typst { "Untitled.typ" } else { "Untitled.md" });
        let Some(f) = app
            .dialog()
            .file()
            .set_file_name(name)
            .add_filter("문서", &["md", "typ", "txt", "markdown"])
            .blocking_save_file()
        else {
            return Ok(None);
        };
        f.into_path().map_err(err)?
    } else {
        current.unwrap()
    };
    let mut doc = state.lock().map_err(err)?;
    doc.store(path, text)?;
    Ok(Some(doc.clone()))
}

#[tauri::command]
pub fn read_image(state: tauri::State<'_, Document>, src: String) -> Result<String, String> {
    let dir = state
        .lock()
        .map_err(err)?
        .dir()
        .ok_or("저장 후 사용하세요.")?
        .canonicalize()
        .map_err(err)?;
    if Path::new(&src).components().any(|c| {
        !matches!(
            c,
            std::path::Component::Normal(_) | std::path::Component::CurDir
        )
    }) {
        return Err("상대 경로만 허용합니다.".into());
    }
    let path = dir.join(src).canonicalize().map_err(err)?;
    if !path.starts_with(&dir) {
        return Err("문서 폴더 밖입니다.".into());
    }
    let mime = match path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "png" => "png",
        "jpg" | "jpeg" => "jpeg",
        "gif" => "gif",
        "webp" => "webp",
        "svg" => "svg+xml",
        _ => return Err("이미지 형식 오류".into()),
    };
    Ok(format!(
        "data:image/{mime};base64,{}",
        STANDARD.encode(fs::read(path).map_err(err)?)
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn local_links() {
        let dir = tempfile::tempdir().unwrap();
        let child = dir.path().join("docs");
        fs::create_dir(&child).unwrap();
        let source = child.join("notes.md");
        let linked = dir.path().join("두 번째.typ");
        fs::write(&source, "notes").unwrap();
        fs::write(&linked, "OK").unwrap();
        let doc = Note::load(source).unwrap();
        for target in ["../두 번째.typ", linked.to_str().unwrap()] {
            let note = Note::load(resolve_document(&doc, target).unwrap()).unwrap();
            assert_eq!(note.text, "OK");
        }
        for target in [
            r"\\server\test.md",
            "//example.com/a.md",
            "https://example.org/a.md",
            "test.exe",
            "absent.md",
            "notes.md:part.md",
            "C:notes.md",
        ] {
            assert!(resolve_document(&doc, target).is_err());
        }
    }

    #[test]
    fn roundtrip() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("한 글.md");
        fs::write(&p, "\u{feff}원문\r\n").unwrap();
        let mut note = Note::load(p.clone()).unwrap();
        assert_eq!(note.text, "원문\n");
        note.store(p.clone(), "편집\n".into()).unwrap();
        assert_eq!(fs::read_to_string(&p).unwrap(), "\u{feff}편집\r\n");
        fs::write(&p, "external").unwrap();
        assert!(note.store(p.clone(), "lost".into()).is_err());
        assert_eq!(fs::read_to_string(&p).unwrap(), "external");
        assert!(note.store(d.path().join("no.exe"), String::new()).is_err());
    }
}
