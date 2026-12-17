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
//   one window     — a file or a link opened while the app is open goes to
//                    the open window (vispectra://opened), not a second one;
//   lan_start/stop — only when the person turns it on: the app's own files
//                    (nothing else: no data, no folders) served read-only
//                    on this computer's network, for a phone on the same
//                    Wi-Fi; off again when asked or when the app closes;
//   edit_external  — a picture of the figure opened in the program the
//                    system uses for it (Inkscape, an image editor…); a
//                    copy in the app's cache folder, watched: each time it
//                    is saved there, the page is told (vispectra://edited)
//                    and reads it back (read_edited).
// The installers register the extensions (src-tauri/windows/hooks.nsh,
// src-tauri/linux/) without taking them from programs that have them.
// Nothing is sent anywhere unasked: no updater, no telemetry.
// ============================================================

use std::collections::{HashMap, HashSet};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream, UdpSocket};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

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
    launch_paths_in(args, None)
}

/// The same, relative paths taken from `cwd` (a second launch's own folder).
fn launch_paths_in(args: impl IntoIterator<Item = std::ffi::OsString>, cwd: Option<&Path>) -> Vec<PathBuf> {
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
        .map(|p| match cwd { Some(dir) if p.is_relative() => dir.join(p), _ => p })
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

// ── One window ──

/// What a second launch hands to the open window.
#[derive(Clone, Serialize)]
struct Opened {
    files: Vec<DroppedFile>,
    link: Option<String>,
}

/// A launch while the app is open: its files (readable by the page, as a
/// drop's) and its link go to the open window, which comes to the front.
fn second_launch(app: &tauri::AppHandle, argv: Vec<String>, cwd: String) {
    let args: Vec<std::ffi::OsString> = argv.into_iter().skip(1).map(Into::into).collect();
    let link = launch_link_of(&args);
    let files = launch_paths_in(args, Some(Path::new(&cwd)));
    if let Ok(mut kept) = app.state::<Dropped>().0.lock() {
        for f in &files { if !kept.contains(f) { kept.push(f.clone()); } }
    }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
    if !files.is_empty() || link.is_some() {
        let _ = app.emit("vispectra://opened", Opened { files: described(&files), link });
    }
}

// ── The app on this computer's network (for a phone) ──

#[derive(Default)]
struct Lan(Mutex<Option<LanServer>>);

struct LanServer {
    port: u16,
    stop: Arc<AtomicBool>,
}

#[derive(Clone, Serialize)]
struct LanInfo {
    port: u16,
    /// http://<this computer on the network>:<port>/ (the first is the likely one).
    urls: Vec<String>,
}

/// This computer's address on its network: the one the system would use
/// to reach a reserved, never-routed address (TEST-NET-1). A UDP socket
/// is only bound and "connected": nothing is sent.
fn lan_address() -> Option<std::net::IpAddr> {
    let s = UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("192.0.2.1:9").ok()?;
    let ip = s.local_addr().ok()?.ip();
    if ip.is_unspecified() || ip.is_loopback() { None } else { Some(ip) }
}

/// The asset a request asks for, as its path in the app's files: no query,
/// no "..", no backslashes; a folder means its index.html. None if refused.
fn asset_path(target: &str) -> Option<String> {
    let path = target.split(['?', '#']).next()?;
    let decoded = urlencoding::decode(path).ok()?.into_owned();
    if !decoded.starts_with('/') || decoded.contains('\\') || decoded.contains('\0') { return None; }
    if decoded.split('/').any(|seg| seg == ".." || seg.starts_with('.') && !seg.is_empty() && seg != ".") { return None; }
    let rel = decoded.trim_start_matches('/');
    Some(if rel.is_empty() || rel.ends_with('/') { format!("{rel}index.html") } else { rel.to_string() })
}

/// One request: GET or HEAD of one of the app's files (`resolve` gives a
/// file's bytes and type from its path), answered and closed.
fn serve_one(mut stream: TcpStream, resolve: impl Fn(&str) -> Option<(Vec<u8>, String)>) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(30)));
    let mut head = Vec::with_capacity(1024);
    let mut buf = [0u8; 1024];
    while !head.windows(4).any(|w| w == b"\r\n\r\n") && head.len() < 8192 {
        match stream.read(&mut buf) { Ok(0) | Err(_) => break, Ok(n) => head.extend_from_slice(&buf[..n]) }
    }
    let line = String::from_utf8_lossy(&head).lines().next().unwrap_or("").to_string();
    let mut parts = line.split(' ');
    let (method, target) = (parts.next().unwrap_or(""), parts.next().unwrap_or(""));
    let reply = |stream: &mut TcpStream, status: &str, kind: &str, body: &[u8], send_body: bool| {
        let headers = format!(
            "HTTP/1.1 {status}\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n",
            body.len()
        );
        let _ = stream.write_all(headers.as_bytes());
        if send_body { let _ = stream.write_all(body); }
    };
    if method != "GET" && method != "HEAD" {
        reply(&mut stream, "405 Method Not Allowed", "text/plain", b"GET only", true);
        return;
    }
    let Some(path) = asset_path(target) else {
        reply(&mut stream, "404 Not Found", "text/plain", b"not found", method == "GET");
        return;
    };
    match resolve(&path) {
        Some((bytes, kind)) => reply(&mut stream, "200 OK", &kind, &bytes, method == "GET"),
        None => reply(&mut stream, "404 Not Found", "text/plain", b"not found", method == "GET"),
    }
}

/// The type a file is served as, by its extension (the webview's own
/// guess takes unknown text, a recipe or a guide page, for HTML).
fn mime_of(path: &str) -> Option<&'static str> {
    let ext = path.rsplit_once('.')?.1.to_ascii_lowercase();
    Some(match ext.as_str() {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json",
        "webmanifest" => "application/manifest+json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "ico" => "image/x-icon",
        "ttf" => "font/ttf",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "wasm" => "application/wasm",
        "md" => "text/markdown; charset=utf-8",
        "yaml" | "yml" => "text/yaml; charset=utf-8",
        "csv" => "text/csv; charset=utf-8",
        "txt" | "cff" => "text/plain; charset=utf-8",
        "pdf" => "application/pdf",
        _ => return None,
    })
}

/// The paths of the app's own files (those built into it).
fn app_files<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> HashSet<String> {
    app.asset_resolver().iter().map(|(k, _)| k.replace('\\', "/").trim_start_matches('/').to_string()).collect()
}

/// One of the app's own files, by path; any other path is None (the
/// resolver would answer index.html for it).
fn app_asset<R: tauri::Runtime>(app: &tauri::AppHandle<R>, files: &HashSet<String>, path: &str) -> Option<(Vec<u8>, String)> {
    if !files.contains(path) { return None; }
    let asset = app.asset_resolver().get(path.to_string())?;
    let kind = mime_of(path).map(str::to_string).unwrap_or(asset.mime_type);
    Some((asset.bytes, kind))
}

/// Serves the app's own files on this computer's network, until stopped.
#[tauri::command]
fn lan_start(app: tauri::AppHandle, lan: State<'_, Lan>) -> Result<LanInfo, String> {
    let mut on = lan.0.lock().map_err(|e| e.to_string())?;
    let urls = |port: u16| -> Vec<String> {
        lan_address().map(|ip| vec![format!("http://{ip}:{port}/")]).unwrap_or_default()
    };
    if let Some(s) = on.as_ref() { return Ok(LanInfo { port: s.port, urls: urls(s.port) }); }
    // A steady port when it is free (a phone that had it keeps it), else any.
    let listener = (8765..8775).find_map(|p| TcpListener::bind(("0.0.0.0", p)).ok())
        .or_else(|| TcpListener::bind(("0.0.0.0", 0)).ok())
        .ok_or_else(|| "LAN_BIND".to_string())?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let stop = Arc::new(AtomicBool::new(false));
    let flag = stop.clone();
    let files = Arc::new(app_files(&app));
    std::thread::spawn(move || {
        while !flag.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((stream, _)) => {
                    let _ = stream.set_nonblocking(false);
                    let (app, files) = (app.clone(), files.clone());
                    std::thread::spawn(move || serve_one(stream, |p| app_asset(&app, &files, p)));
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(80)),
                Err(_) => std::thread::sleep(Duration::from_millis(200)),
            }
        }
    });
    *on = Some(LanServer { port, stop });
    Ok(LanInfo { port, urls: urls(port) })
}

/// Stops serving on the network.
#[tauri::command]
fn lan_stop(lan: State<'_, Lan>) -> Result<(), String> {
    if let Some(s) = lan.0.lock().map_err(|e| e.to_string())?.take() { s.stop.store(true, Ordering::Relaxed); }
    Ok(())
}

// ── A picture edited in another program ──

/// The copies being edited: id → (file, when it was last seen changed).
#[derive(Default)]
struct Editing(Mutex<HashMap<String, (PathBuf, Option<SystemTime>)>>);

/// An id the page gave, kept to letters, digits, - and _.
fn plain_id(raw: &str) -> Option<String> {
    let id: String = raw.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_').take(64).collect();
    if id.is_empty() { None } else { Some(id) }
}

/// The picture's extension, among those an editor opens (svg, png, jpg, gif, webp).
fn picture_ext(name: &str) -> Option<&'static str> {
    match name.rsplit('.').next()?.to_ascii_lowercase().as_str() {
        "svg" => Some("svg"), "png" => Some("png"), "jpg" | "jpeg" => Some("jpg"), "gif" => Some("gif"), "webp" => Some("webp"),
        _ => None,
    }
}

/// When a file was last changed, and its size (None if it cannot be read).
fn stamp(path: &Path) -> Option<(SystemTime, u64)> {
    let m = std::fs::metadata(path).ok()?;
    Some((m.modified().ok()?, m.len()))
}

/// Writes the picture to the cache folder, opens it in the system's program
/// for it, and watches it: each save there is told to the page.
#[tauri::command]
fn edit_external(app: tauri::AppHandle, editing: State<'_, Editing>, request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("expected the picture's bytes".into()) };
    let header = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    let id = plain_id(&header("x-edit-id")).ok_or("no id")?;
    let ext = picture_ext(&plain_name(&header("x-file-name"))).ok_or("not a picture")?;
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("edit");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = dir.join(format!("vispectra-{id}.{ext}"));
    std::fs::write(&file, bytes).map_err(|e| format!("{}: {e}", file.display()))?;
    let first = stamp(&file).map(|s| s.0);
    let watching = {
        let mut map = editing.0.lock().map_err(|e| e.to_string())?;
        let was = map.contains_key(&id);
        map.insert(id.clone(), (file.clone(), first));
        was
    };
    app.opener().open_path(file.to_string_lossy(), None::<&str>).map_err(|e| e.to_string())?;
    if !watching {
        let app = app.clone();
        std::thread::spawn(move || watch(app, id));
    }
    Ok(file.display().to_string())
}

/// Polls one copy (twice a second): a change that has settled (the same
/// size and time on two looks) is told to the page. Ends with edit_stop.
fn watch(app: tauri::AppHandle, id: String) {
    let mut last: Option<(SystemTime, u64)> = None;
    loop {
        std::thread::sleep(Duration::from_millis(500));
        let entry = match app.state::<Editing>().0.lock() { Ok(m) => m.get(&id).cloned(), Err(_) => None };
        let Some((file, seen)) = entry else { return };
        let Some(now) = stamp(&file) else { continue };
        let settled = last == Some(now);
        last = Some(now);
        if settled && now.1 > 0 && seen != Some(now.0) {
            if let Ok(mut m) = app.state::<Editing>().0.lock() { if let Some(e) = m.get_mut(&id) { e.1 = Some(now.0); } }
            let _ = app.emit("vispectra://edited", id.clone());
        }
    }
}

/// The edited copy's bytes.
#[tauri::command]
fn read_edited(editing: State<'_, Editing>, id: String) -> Result<Response, String> {
    let file = editing.0.lock().map_err(|e| e.to_string())?.get(&id).map(|e| e.0.clone()).ok_or("not being edited")?;
    std::fs::read(&file).map(Response::new).map_err(|e| format!("{}: {e}", file.display()))
}

/// Stops watching a copy (and removes it).
#[tauri::command]
fn edit_stop(editing: State<'_, Editing>, id: String) -> Result<(), String> {
    if let Some((file, _)) = editing.0.lock().map_err(|e| e.to_string())?.remove(&id) { let _ = std::fs::remove_file(file); }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Opened with files (double click, "Open with"): the page may read them.
    let args: Vec<std::ffi::OsString> = std::env::args_os().skip(1).collect();
    let link = launch_link_of(&args);
    let launched = launch_paths(args);
    tauri::Builder::default()
        // First: a second launch hands its files and link to this window.
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| second_launch(app, argv, cwd)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Dropped(Mutex::new(launched.clone())))
        .manage(Launched(Mutex::new(launched)))
        .manage(LaunchLink(Mutex::new(link)))
        .manage(Lan::default())
        .manage(Editing::default())
        .on_window_event(|window, event| {
            if let WindowEvent::DragDrop(drop) = event { on_drag_drop(window, drop); }
        })
        .invoke_handler(tauri::generate_handler![
            save_file, open_external, read_dropped, launch_files, launch_link, fetch_url,
            lan_start, lan_stop, edit_external, read_edited, edit_stop
        ])
        .build(tauri::generate_context!())
        .expect("error while running Vispectra")
        .run(|app, event| {
            // Closing: the network serving stops and the edited copies go.
            if let tauri::RunEvent::Exit = event {
                if let Ok(mut on) = app.state::<Lan>().0.lock() { if let Some(s) = on.take() { s.stop.store(true, Ordering::Relaxed); } }
                if let Ok(mut m) = app.state::<Editing>().0.lock() { for (_, (f, _)) in m.drain() { let _ = std::fs::remove_file(f); } }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::{app_asset, app_files, asset_path, mime_of, serve_one, download, expand, https_host, is_cloud, launch_link_of, launch_paths, launch_paths_in, picture_ext, plain_id, plain_name};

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
    fn a_second_launch_takes_its_relative_paths_from_its_own_folder() {
        let dir = std::env::temp_dir().join(format!("vispectra-second-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("b.csv"), "x").unwrap();
        assert_eq!(launch_paths_in(["b.csv".into()], Some(&dir)), vec![dir.join("b.csv")]);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn the_network_serves_only_the_apps_files() {
        assert_eq!(asset_path("/"), Some("index.html".into()));
        assert_eq!(asset_path("/?x=1"), Some("index.html".into()));
        assert_eq!(asset_path("/src/main.js"), Some("src/main.js".into()));
        assert_eq!(asset_path("/docs/"), Some("docs/index.html".into()));
        assert_eq!(asset_path("/a%20b.css"), Some("a b.css".into()));
        assert_eq!(asset_path("/../etc/passwd"), None);
        assert_eq!(asset_path("/%2e%2e/etc/passwd"), None);
        assert_eq!(asset_path("/.git/config"), None);
        assert_eq!(asset_path("/a\\..\\b"), None);
        assert_eq!(asset_path("http://evil/x"), None);
    }

    #[test]
    fn the_network_answers_get_and_head_and_nothing_else() {
        use std::io::{Read, Write};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let ask = |req: &str| -> String {
            let mut c = std::net::TcpStream::connect(addr).unwrap();
            c.write_all(req.as_bytes()).unwrap();
            let (stream, _) = listener.accept().unwrap();
            serve_one(stream, |p| (p == "index.html").then(|| (b"<p>hi</p>".to_vec(), "text/html".to_string())));
            let mut out = String::new();
            c.read_to_string(&mut out).unwrap();
            out
        };
        let ok = ask("GET /?x HTTP/1.1\r\nHost: a\r\n\r\n");
        assert!(ok.starts_with("HTTP/1.1 200 OK") && ok.contains("Content-Type: text/html") && ok.ends_with("<p>hi</p>"));
        let head = ask("HEAD / HTTP/1.1\r\n\r\n");
        assert!(head.starts_with("HTTP/1.1 200") && head.contains("Content-Length: 9") && !head.contains("<p>"));
        assert!(ask("GET /x.js HTTP/1.1\r\n\r\n").starts_with("HTTP/1.1 404"));
        assert!(ask("GET /../../etc/passwd HTTP/1.1\r\n\r\n").starts_with("HTTP/1.1 404"));
        assert!(ask("POST / HTTP/1.1\r\n\r\n").starts_with("HTTP/1.1 405"));
    }

    /// The app's own built-in files, as the network serves them.
    #[test]
    fn the_built_in_files_are_served_as_themselves() {
        let app = tauri::test::mock_builder().build(tauri::generate_context!()).unwrap();
        let h = app.handle();
        let files = app_files(h);
        let (page, kind) = app_asset(h, &files, "index.html").unwrap();
        assert!(kind.starts_with("text/html") && String::from_utf8_lossy(&page).contains("entradaArchivos"));
        let (_, kind) = app_asset(h, &files, "src/main.js").unwrap();
        assert!(kind.starts_with("text/javascript"));
        let yaml = files.iter().find(|f| f.starts_with("examples/") && f.ends_with(".yaml")).expect("an example recipe");
        let (_, kind) = app_asset(h, &files, yaml).unwrap();
        assert!(kind.starts_with("text/yaml"), "{yaml}: {kind}");
        assert!(app_asset(h, &files, "src/missing.js").is_none());
        assert!(!files.iter().any(|f| f.starts_with('.') || f.contains("/.")));
    }

    #[test]
    fn served_files_have_their_own_types() {
        assert_eq!(mime_of("examples/a.yaml"), Some("text/yaml; charset=utf-8"));
        assert_eq!(mime_of("docs/guide/start.md"), Some("text/markdown; charset=utf-8"));
        assert_eq!(mime_of("src/ui.js"), Some("text/javascript; charset=utf-8"));
        assert_eq!(mime_of("manifest.webmanifest"), Some("application/manifest+json"));
        assert_eq!(mime_of("assets/x.WEBP"), Some("image/webp"));
        assert_eq!(mime_of("LICENSE"), None);
    }

    #[test]
    fn edited_pictures_are_pictures_with_plain_ids() {
        assert_eq!(picture_ext("scheme.SVG"), Some("svg"));
        assert_eq!(picture_ext("x.jpeg"), Some("jpg"));
        assert_eq!(picture_ext("x.exe"), None);
        assert_eq!(plain_id("a1-b_2/../x"), Some("a1-b_2x".into()));
        assert_eq!(plain_id("../"), None);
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
