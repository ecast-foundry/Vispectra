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
//                    and may read those, and only those (read_dropped);
//   opened files   — a file opened with the app (double click, "Open
//                    with") arrives as an argument; the page asks for
//                    them once (launch_files) and reads them the same way;
//   vispectra://   — a link (vispectra://doi/10.5281/zenodo.N) opens the
//                    app with it as an argument; the page asks for it once
//                    (launch_link) and opens it as its #doi= link (it asks
//                    the person before downloading anything);
//   fetch_url      — the data a recipe points at (a Zenodo deposit, a
//                    Drive or OneDrive link), after the page has asked
//                    the person: https only (redirects too), a size
//                    limit, no cookies, a plain user agent. The window's
//                    own content policy still connects to no site.
// The installers register the extensions (src-tauri/windows/hooks.nsh,
// src-tauri/linux/) without taking them from programs that have them.
// Nothing is sent anywhere unasked: no updater, no telemetry.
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

// ── Downloads ──

/// Sites that answer with a page (a sign-in, a warning) instead of the file.
const CLOUDS: [&str; 6] = ["google.com", "googleusercontent.com", "onedrive.live.com", "sharepoint.com", "1drv.ms", "dropbox.com"];

/// The host of an https address, or None.
fn https_host(url: &str) -> Option<String> {
    let rest = url.strip_prefix("https://")?;
    let host = rest.split(['/', '?', '#']).next()?.rsplit('@').next()?.split(':').next()?.to_ascii_lowercase();
    if host.is_empty() { None } else { Some(host) }
}

fn is_cloud(host: &str) -> bool {
    CLOUDS.iter().any(|c| host == *c || host.ends_with(&format!(".{c}")))
}

/// Downloads `url` (at most `limit` bytes). Errors as "CODE|detail", the
/// page's codes (services/remote.js).
fn download(url: &str, limit: u64) -> Result<Vec<u8>, String> {
    let host = https_host(url).ok_or_else(|| "REMOTE_NOT_HTTPS|".to_string())?;
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .https_only(true)
        .max_redirects(10)
        .timeout_global(Some(std::time::Duration::from_secs(600)))
        .user_agent("Vispectra")
        .http_status_as_error(false)
        .build()
        .into();
    let mut res = agent.get(url).call().map_err(|e| format!("REMOTE_REFUSED|{host}: {e}"))?;
    let status = res.status().as_u16();
    if !(200..300).contains(&status) { return Err(format!("REMOTE_STATUS|{host}|{status}")); }
    let html = res.headers().get("content-type").and_then(|v| v.to_str().ok()).is_some_and(|t| t.starts_with("text/html"));
    if html && is_cloud(&host) { return Err(format!("REMOTE_PAGE|{host}")); }
    match res.body_mut().with_config().limit(limit).read_to_vec() {
        Ok(bytes) => Ok(bytes),
        Err(ureq::Error::BodyExceedsLimit(_)) => Err(format!("REMOTE_TOO_BIG|{host}")),
        Err(e) => Err(format!("REMOTE_REFUSED|{host}: {e}")),
    }
}

/// The bytes at an https address, for the page (it asked the person first).
#[tauri::command]
async fn fetch_url(url: String, limit: u64) -> Result<Response, String> {
    let bytes = tauri::async_runtime::spawn_blocking(move || download(&url, limit))
        .await
        .map_err(|e| format!("REMOTE_REFUSED|{e}"))??;
    Ok(Response::new(bytes))
}

// ── Dropped files ──

/// The files of the last drop (or of the launch): the only ones the page may read.
#[derive(Default)]
struct Dropped(Mutex<Vec<PathBuf>>);

/// The files the app was opened with, until the page takes them.
#[derive(Default)]
struct Launched(Mutex<Vec<PathBuf>>);

/// The vispectra:// link the app was opened with, until the page takes it.
#[derive(Default)]
struct LaunchLink(Mutex<Option<String>>);

/// The first vispectra:// link among the arguments (at most 2 KB).
fn launch_link_of(args: &[std::ffi::OsString]) -> Option<String> {
    args.iter()
        .map(|a| a.to_string_lossy().into_owned())
        .find(|a| a.len() <= 2048 && a.to_ascii_lowercase().starts_with("vispectra:"))
}

/// The link the app was opened with, once.
#[tauri::command]
fn launch_link(link: State<'_, LaunchLink>) -> Result<Option<String>, String> {
    Ok(link.0.lock().map_err(|e| e.to_string())?.take())
}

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

/// The files among the arguments the app was started with (folders opened;
/// options and anything that is not on disk left out).
fn launch_paths(args: impl IntoIterator<Item = std::ffi::OsString>) -> Vec<PathBuf> {
    let paths: Vec<PathBuf> = args
        .into_iter()
        .filter(|a| !a.to_string_lossy().starts_with('-'))
        // Linux launchers give file:// addresses (Exec=… %U, for links too).
        .map(|a| {
            let s = a.to_string_lossy();
            match s.strip_prefix("file://") {
                Some(rest) => PathBuf::from(urlencoding::decode(rest).map(|d| d.into_owned()).unwrap_or_else(|_| rest.to_string())),
                None => PathBuf::from(a),
            }
        })
        .filter(|p| p.exists())
        .collect();
    expand(&paths)
}

fn described(files: &[PathBuf]) -> Vec<DroppedFile> {
    files
        .iter()
        .map(|p| DroppedFile {
            path: p.to_string_lossy().into_owned(),
            name: p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
        })
        .collect()
}

/// The files the app was opened with, once: later calls get none.
#[tauri::command]
fn launch_files(launched: State<'_, Launched>) -> Result<Vec<DroppedFile>, String> {
    let files = std::mem::take(&mut *launched.0.lock().map_err(|e| e.to_string())?);
    Ok(described(&files))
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
            let files = described(&files);
            let _ = window.emit("vispectra://drop", DropNotice { files, x: at.x, y: at.y });
        }
        _ => {}
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Opened with files (double click, "Open with"): the page may read them.
    let args: Vec<std::ffi::OsString> = std::env::args_os().skip(1).collect();
    let link = launch_link_of(&args);
    let launched = launch_paths(args);
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Dropped(Mutex::new(launched.clone())))
        .manage(Launched(Mutex::new(launched)))
        .manage(LaunchLink(Mutex::new(link)))
        .on_window_event(|window, event| {
            if let WindowEvent::DragDrop(drop) = event { on_drag_drop(window, drop); }
        })
        .invoke_handler(tauri::generate_handler![save_file, open_external, read_dropped, launch_files, launch_link, fetch_url])
        .run(tauri::generate_context!())
        .expect("error while running Vispectra");
}

#[cfg(test)]
mod tests {
    use super::{download, expand, https_host, is_cloud, launch_link_of, launch_paths, plain_name};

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
    fn the_files_it_was_opened_with_are_taken_and_nothing_else() {
        let dir = std::env::temp_dir().join(format!("vispectra-launch-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("muestra 1.spc");
        std::fs::write(&file, "x").unwrap();
        let args = [file.clone().into_os_string(), "--flag".into(), dir.join("missing.csv").into_os_string()];
        assert_eq!(launch_paths(args), vec![file]);
        assert!(launch_paths(Vec::<std::ffi::OsString>::new()).is_empty());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn a_vispectra_link_among_the_arguments_and_file_addresses() {
        let args: Vec<std::ffi::OsString> = vec!["--x".into(), "VISPECTRA://doi/10.5281/zenodo.5".into()];
        assert_eq!(launch_link_of(&args), Some("VISPECTRA://doi/10.5281/zenodo.5".into()));
        assert_eq!(launch_link_of(&["/tmp/a.csv".into()]), None);
        let dir = std::env::temp_dir().join(format!("vispectra-uri-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("muestra 1.csv");
        std::fs::write(&file, "x").unwrap();
        let uri = format!("file://{}", file.to_string_lossy().replace(' ', "%20"));
        assert_eq!(launch_paths([std::ffi::OsString::from(uri), "vispectra://doi/1".into()]), vec![file]);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn downloads_are_https_only_and_clouds_are_known() {
        assert_eq!(https_host("https://Zenodo.org/api/records/1"), Some("zenodo.org".into()));
        assert_eq!(https_host("https://user@host.org:443/x"), Some("host.org".into()));
        assert_eq!(https_host("http://zenodo.org/x"), None);
        assert_eq!(https_host("file:///etc/passwd"), None);
        assert!(download("http://example.org/a.csv", 10).unwrap_err().starts_with("REMOTE_NOT_HTTPS"));
        assert!(is_cloud("drive.google.com") && is_cloud("drive.usercontent.google.com") && is_cloud("x.sharepoint.com"));
        assert!(!is_cloud("zenodo.org") && !is_cloud("notgoogle.com"));
    }

    /// On the network: cargo test -- --ignored
    #[test]
    #[ignore]
    fn a_real_zenodo_record_and_its_limit() {
        let json = download("https://zenodo.org/api/records/25303997", 1 << 20).unwrap();
        assert!(String::from_utf8_lossy(&json).contains("\"files\""));
        assert!(download("https://zenodo.org/api/records/25303997", 10).unwrap_err().starts_with("REMOTE_TOO_BIG"));
        assert!(download("https://zenodo.org/api/records/0", 1 << 20).unwrap_err().starts_with("REMOTE_STATUS"));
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
