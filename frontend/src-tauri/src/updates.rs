use serde_json::{json, Value};
use std::fs;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};
use uuid::Uuid;

fn launcher_data(_app: &AppHandle) -> Result<PathBuf, String> {
    tauri::api::path::data_dir()
        .map(|p| p.join("aerolauncher"))
        .ok_or_else(|| "Missing user data directory".to_owned())
}

fn launcher_path_allowed(path: &std::path::Path) -> bool {
    #[cfg(windows)]
    {
        let roots = [
            std::env::var_os("LOCALAPPDATA").map(|p| PathBuf::from(p).join("Programs")),
            std::env::var_os("ProgramFiles").map(PathBuf::from),
            std::env::var_os("ProgramFiles(x86)").map(PathBuf::from),
        ];
        roots.into_iter().flatten().any(|root| {
            let expected = root.join("aerolauncher").join("aerolauncher.exe");
            path.to_string_lossy()
                .eq_ignore_ascii_case(&expected.to_string_lossy())
        })
    }
    #[cfg(target_os = "macos")]
    {
        let bundle = "Applications/aerolauncher.app/Contents/MacOS/aerolauncher";
        path == PathBuf::from("/").join(bundle)
            || std::env::var_os("HOME").is_some_and(|home| path == PathBuf::from(home).join(bundle))
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = path;
        false
    }
}

fn request(app: AppHandle, target: Option<String>) -> Result<Value, String> {
    let root = launcher_data(&app)?;
    let launcher =
        PathBuf::from(fs::read_to_string(root.join("update-v1")).map_err(|e| e.to_string())?);
    if !launcher.is_absolute() || !launcher_path_allowed(&launcher) {
        return Err("Missing AeroLauncher".into());
    }
    let key = Uuid::new_v4().simple().to_string();
    let dir = root.join(format!("update-{key}"));
    fs::create_dir(&dir).map_err(|e| e.to_string())?;
    let result = (|| -> Result<Value, String> {
        let request = json!({
            "id": "thrust stand",
            "current": app.package_info().version.to_string(),
            "target": target,
            "executable": std::env::current_exe().map_err(|e| e.to_string())?,
            "pid": std::process::id()
        });
        fs::write(dir.join("request"), request.to_string()).map_err(|e| e.to_string())?;
        let mut child = Command::new(launcher)
            .current_dir(&root)
            .arg(format!("--aero-update={key}"))
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| e.to_string())?;
        // A secondary Electron process can exit immediately after forwarding the request.
        std::thread::spawn(move || {
            let _ = child.wait();
        });
        let timeout = Duration::from_secs(if target.is_some() { 300 } else { 20 });
        let start = Instant::now();
        while start.elapsed() < timeout {
            if let Ok(bytes) = fs::read(dir.join("reply")) {
                let reply: Value = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
                if target.is_some() && reply["ready"] == true {
                    return Ok(json!({ "key": key }));
                }
                if target.is_some() || reply["error"] == true {
                    return Err("Update unavailable".into());
                }
                return Ok(reply);
            }
            std::thread::sleep(Duration::from_millis(150));
        }
        Err("AeroLauncher timed out".into())
    })();
    if !matches!(&result, Ok(value) if value["key"] == key) {
        let _ = fs::remove_dir_all(dir);
    }
    result
}

#[tauri::command]
pub async fn launcher_update(app: AppHandle, target: Option<String>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || request(app, target))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn restart_for_update(app: AppHandle, key: String) -> Result<(), String> {
    let id = Uuid::parse_str(&key).map_err(|e| e.to_string())?;
    let dir = launcher_data(&app)?.join(format!("update-{}", id.simple()));
    let request: Value =
        serde_json::from_slice(&fs::read(dir.join("request")).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
    let reply: Value =
        serde_json::from_slice(&fs::read(dir.join("reply")).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
    if request["pid"] != std::process::id()
        || !request["target"].is_string()
        || reply["ready"] != true
    {
        return Err("Expired update request".into());
    }
    fs::write(dir.join("approved"), key).map_err(|e| e.to_string())?;
    // Closing the main window runs the existing backend shutdown handler.
    app.get_window("main")
        .ok_or_else(|| "Window closed".to_owned())?
        .close()
        .map_err(|e| e.to_string())
}
