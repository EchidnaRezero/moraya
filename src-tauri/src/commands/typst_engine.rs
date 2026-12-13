use std::path::Path;
fn run_typst(
    bin: &str,
    root: &Path,
    work: &Path,
    source: &str,
    output: &Path,
    extra: &[&str],
) -> Result<std::process::Output, String> {
    let mut cmd = std::process::Command::new(bin);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd.arg("compile").arg("--root").arg(root);
    for arg in extra {
        cmd.arg(arg);
    }
    cmd.arg("-").arg(output).current_dir(work);

    pipe_source(cmd, source)
}

/// Feed `source` to a prepared Typst command on stdin and collect its output.
///
/// Shared by `compile` and `eval`: both read the document from stdin so nothing
/// is ever written into the user's folder.
fn pipe_source(
    mut cmd: std::process::Command,
    source: &str,
) -> Result<std::process::Output, String> {
    use std::io::Write;

    cmd.stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|_| "Failed to launch the Typst engine".to_string())?;
    {
        let stdin = child
            .stdin
            .as_mut()
            .ok_or_else(|| "Cannot reach the Typst engine".to_string())?;
        stdin
            .write_all(source.as_bytes())
            .map_err(|_| "Cannot send source to the Typst engine".to_string())?;
    }
    child
        .wait_with_output()
        .map_err(|_| "The Typst engine did not complete".to_string())
}
fn compile_source_to_svg_pages(
    bin: &str,
    root: &Path,
    work: &Path,
    source: &str,
) -> Result<Vec<String>, String> {
    let clear_pages = || {
        if let Ok(rd) = std::fs::read_dir(work) {
            for e in rd.flatten() {
                let name = e.file_name();
                let name = name.to_string_lossy();
                if name.starts_with("page-") && name.ends_with(".svg") {
                    let _ = std::fs::remove_file(e.path());
                }
            }
        }
    };
    clear_pages();

    let output = run_typst(
        bin,
        root,
        work,
        source,
        &work.join("page-{p}.svg"),
        &["--format", "svg"],
    )?;

    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        let msg: String = err.lines().take(12).collect::<Vec<_>>().join("\n");
        let msg = if msg.trim().is_empty() {
            "Typst compilation failed".to_string()
        } else {
            msg.chars().take(1200).collect()
        };
        return Err(msg);
    }

    // Collect page-<n>.svg, numeric-sorted, then clean up.
    let mut pages: Vec<(u32, String)> = Vec::new();
    if let Ok(rd) = std::fs::read_dir(work) {
        for e in rd.flatten() {
            let fname = e.file_name();
            let fname = fname.to_string_lossy();
            if let Some(mid) = fname
                .strip_prefix("page-")
                .and_then(|s| s.strip_suffix(".svg"))
            {
                if let Ok(n) = mid.parse::<u32>() {
                    if let Ok(svg) = std::fs::read_to_string(e.path()) {
                        pages.push((n, svg));
                    }
                }
            }
        }
    }
    clear_pages();
    pages.sort_by_key(|(n, _)| *n);
    Ok(pages.into_iter().map(|(_, s)| s).collect())
}
fn compile(source: &str, dir: Option<std::path::PathBuf>) -> Result<Vec<String>, String> {
    let work = tempfile::tempdir().map_err(|e| e.to_string())?;
    let bin = std::env::split_paths(&std::env::var_os("PATH").unwrap_or_default())
        .filter(|p| p.is_absolute())
        .map(|p| p.join("typst.exe"))
        .find(|p| p.is_file())
        .ok_or("Typst CLI를 PATH에서 찾지 못했습니다.")?;
    compile_source_to_svg_pages(
        bin.to_str().ok_or("Typst 경로 오류")?,
        dir.as_deref().unwrap_or(work.path()),
        work.path(),
        source,
    )
}

#[tauri::command]
pub async fn typst_compile_source(
    state: tauri::State<'_, super::file::Document>,
    source: String,
) -> Result<Vec<String>, String> {
    let dir = state.lock().map_err(|e| e.to_string())?.dir();
    tauri::async_runtime::spawn_blocking(move || compile(&source, dir))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pages() {
        let d = tempfile::tempdir().unwrap();
        std::fs::write(d.path().join("part.typ"), "= 한글").unwrap();
        let p = compile(
            "#include \"part.typ\"\n#pagebreak()\n$ x^2 $",
            Some(d.path().into()),
        )
        .unwrap();
        assert_eq!(p.len(), 2);
        assert!(p.iter().all(|s| s.contains("<svg")));
        assert!(compile("#let =", None).is_err());
    }
}
