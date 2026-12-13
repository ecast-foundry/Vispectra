// ============================================================
// Vispectra desktop: the web app in a window of its own
// ============================================================
// The app is the same files as the website (staged into dist/ by
// tools/stage-desktop.mjs); it reads and draws everything itself. The
// window adds only what a browser does by itself and a webview does not:
//   save_file      — the system's "Save as" dialog, then write the bytes
//                    (the page never chooses a path itself);
//   open_external  — links to other sites open in the system's browser;
//   dropped files  — the window takes the drop (a webview would open the
//                    file as a page); the page is told the files' names
//                    and may read those, and only those (read_dropped).
// Nothing is sent anywhere: no updater, no telemetry.
// ============================================================

use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::Serialize;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{DragDropEvent, Emitter, Manager, State, WindowEvent};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

/// A file name from the page, kept to a plain name (no folders).
fn plain_name(raw: &str) -> String {
    let decoded = urlencoding::decode(raw).map(|s| s.into_owned()).unwrap_or_default();
    let name = decoded.rsplit(['/', '\\']).next().unwrap_or("").trim().to_string();
    if name.is_empty() || name == "." || name == ".." { "vispectra".into() } else { name }
}

/// Asks where to save `name` and writes the request's bytes there.
/// Returns the path written, or None if the person cancelled.
#[tauri::command]
async fn save_file(app: tauri::AppHandle, request: Request<'_>) -> Result<Option<String>, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the file's bytes".into());
    };
    let name = plain_name(
        request.headers().get("x-file-name").and_then(|v| v.to_str().ok()).unwrap_or(""),
    );
    let mut dialog = app.dialog().file().set_file_name(&name);
    if let Some(ext) = name.rsplit_once('.').map(|(_, e)| e.to_string()).filter(|e| !e.is_empty() && e.len() <= 8) {
        dialog = dialog.add_filter(ext.to_uppercase(), &[ext.as_str()]);
    }
    // A blocking dialog is fine here: async commands do not run on the main thread.
    let Some(chosen) = dialog.blocking_save_file() else { return Ok(None) };
    let path: PathBuf = chosen.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path, bytes).map_err(|e| format!("{}: {e}", path.display()))?;
    Ok(Some(path.display().to_string()))
}

/// Opens a link to another site (or mail) in the system's own program.
#[tauri::command]
fn open_external(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let lower = url.to_ascii_lowercase();
    if !(lower.starts_with("https://") || lower.starts_with("http://") || lower.starts_with("mailto:")) {
        return Err("only web and mail links".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

// ── Dropped files ──

/// The files of the last drop: the only ones the page may read.
#[derive(Default)]
struct Dropped(Mutex<Vec<PathBuf>>);

/// What the page is told about a drop.
#[derive(Clone, Serialize)]
struct DropNotice {
    files: Vec<DroppedFile>,
    /// Where it was dropped, in CSS pixels of the window.
    x: f64,
    y: f64,
}

#[derive(Clone, Serialize)]
struct DroppedFile {
    path: String,
    name: String,
}

/// Most files taken from one drop (folders are opened, as in a browser).
const MAX_DROPPED: usize = 2000;

/// The files of a drop: files as they are, folders opened (hidden ones
/// skipped), sorted by name within each folder.
fn expand(paths: &[PathBuf]) -> Vec<PathBuf> {
    fn walk(path: &Path, out: &mut Vec<PathBuf>) {
        if out.len() >= MAX_DROPPED { return; }
        if path.is_file() { out.push(path.to_path_buf()); return; }
        let Ok(entries) = std::fs::read_dir(path) else { return };
        let mut children: Vec<PathBuf> = entries
            .filter_map(|e| e.ok().map(|e| e.path()))
            .filter(|p| !p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with('.')))
            .collect();
        children.sort();
        for child in children { walk(&child, out); }
    }
    let mut out = Vec::new();
    for p in paths { walk(p, &mut out); }
    out
}

/// The bytes of a file of the last drop; any other path is refused.
#[tauri::command]
fn read_dropped(dropped: State<'_, Dropped>, path: String) -> Result<Response, String> {
    let wanted = PathBuf::from(&path);
    if !dropped.0.lock().map_err(|e| e.to_string())?.contains(&wanted) {
        return Err("not a dropped file".into());
    }
    std::fs::read(&wanted).map(Response::new).map_err(|e| format!("{path}: {e}"))
}

fn on_drag_drop(window: &tauri::Window, event: &DragDropEvent) {
    match event {
        DragDropEvent::Enter { .. } => { let _ = window.emit("vispectra://drag", true); }
        DragDropEvent::Leave => { let _ = window.emit("vispectra://drag", false); }
        DragDropEvent::Drop { paths, position } => {
            let _ = window.emit("vispectra://drag", false);
            let files = expand(paths);
            if let Ok(mut kept) = window.state::<Dropped>().0.lock() { *kept = files.clone(); }
            let at = position.to_logical::<f64>(window.scale_factor().unwrap_or(1.0));
            let files = files
                .iter()
                .map(|p| DroppedFile {
                    path: p.to_string_lossy().into_owned(),
                    name: p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
                })
                .collect();
            let _ = window.emit("vispectra://drop", DropNotice { files, x: at.x, y: at.y });
        }
        _ => {}
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Dropped::default())
        .on_window_event(|window, event| {
            if let WindowEvent::DragDrop(drop) = event { on_drag_drop(window, drop); }
        })
        .invoke_handler(tauri::generate_handler![save_file, open_external, read_dropped])
        .run(tauri::generate_context!())
        .expect("error while running Vispectra");
}

#[cfg(test)]
mod tests {
    use super::{expand, plain_name};

    #[test]
    fn a_dropped_folder_gives_its_files_in_order_without_hidden_ones() {
        let dir = std::env::temp_dir().join(format!("vispectra-drop-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("sub")).unwrap();
        for f in ["b.csv", "a.csv", ".hidden", "sub/c.png"] { std::fs::write(dir.join(f), "x").unwrap(); }
        let names: Vec<String> = expand(&[dir.clone()]).iter()
            .map(|p| p.strip_prefix(&dir).unwrap().to_string_lossy().replace('\\', "/")).collect();
        assert_eq!(names, ["a.csv", "b.csv", "sub/c.png"]);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn names_stay_plain() {
        assert_eq!(plain_name("figura%201.pdf"), "figura 1.pdf");
        assert_eq!(plain_name("..%2F..%2Fetc%2Fpasswd"), "passwd");
        assert_eq!(plain_name("C%3A%5CWindows%5Cx.dll"), "x.dll");
        assert_eq!(plain_name(""), "vispectra");
        assert_eq!(plain_name("%2E%2E"), "vispectra");
    }
}
