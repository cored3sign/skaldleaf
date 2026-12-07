mod opinion;
mod quit;
mod vault;

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WindowEvent};

use crate::quit::QuitGate;

/// The open vault's canonical root. Every file command resolves against it.
#[derive(Default)]
struct VaultState(Mutex<Option<PathBuf>>);

#[derive(Serialize)]
struct VaultInfo {
  path: String,
  name: String,
}

#[derive(Serialize)]
struct ImportFile {
  name: String,
  contents: String,
}

fn info(root: &Path) -> VaultInfo {
  VaultInfo {
    path: root.to_string_lossy().into_owned(),
    name: root.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
  }
}

fn root(state: &State<VaultState>) -> Result<PathBuf, String> {
  state.0.lock().unwrap().clone().ok_or_else(|| "NoVault: no vault is open".to_string())
}

#[tauri::command]
fn vault_create(dir: String, state: State<VaultState>) -> Result<VaultInfo, String> {
  let dir = vault::absolute(&dir).map_err(|e| e.to_string())?;
  let root = vault::create_vault(&dir).map_err(|e| e.to_string())?;
  *state.0.lock().unwrap() = Some(root.clone());
  Ok(info(&root))
}

#[tauri::command]
fn vault_open(dir: String, state: State<VaultState>) -> Result<VaultInfo, String> {
  let dir = vault::absolute(&dir).map_err(|e| e.to_string())?;
  let root = vault::open_vault(&dir).map_err(|e| e.to_string())?;
  *state.0.lock().unwrap() = Some(root.clone());
  Ok(info(&root))
}

#[tauri::command]
fn vault_close(state: State<VaultState>) {
  *state.0.lock().unwrap() = None;
}

#[tauri::command]
fn vault_list(dir: String, exts: Vec<String>, state: State<VaultState>) -> Result<Vec<String>, String> {
  let exts: Vec<&str> = exts.iter().map(String::as_str).collect();
  vault::list_files(&root(&state)?, &dir, &exts).map_err(|e| e.to_string())
}

#[tauri::command]
fn vault_read(rel: String, state: State<VaultState>) -> Result<String, String> {
  let path = vault::resolve(&root(&state)?, &rel).map_err(|e| e.to_string())?;
  std::fs::read_to_string(path).map_err(|e| vault::VaultError::from(e).to_string())
}

#[tauri::command]
fn vault_write(rel: String, contents: String, create_new: bool, state: State<VaultState>) -> Result<(), String> {
  vault::writable(&rel).map_err(|e| e.to_string())?;
  let path = vault::resolve(&root(&state)?, &rel).map_err(|e| e.to_string())?;
  vault::atomic_write(&path, &contents, create_new).map_err(|e| e.to_string())
}

#[tauri::command]
fn vault_exists(rel: String, state: State<VaultState>) -> Result<bool, String> {
  let path = vault::resolve(&root(&state)?, &rel).map_err(|e| e.to_string())?;
  Ok(path.exists())
}

#[tauri::command]
fn import_read(path: String) -> Result<ImportFile, String> {
  let path = vault::absolute(&path).map_err(|e| e.to_string())?;
  let (name, contents) = vault::read_import(&path).map_err(|e| e.to_string())?;
  Ok(ImportFile { name, contents })
}

/// The page has saved what was pending; quit for real.
#[tauri::command]
fn app_quit(app: AppHandle, gate: State<QuitGate>) {
  gate.release();
  app.exit(0);
}

/// Asks the page to save pending work, and quits anyway after three seconds if it never answers.
fn ask_page_to_save(app: &AppHandle) {
  if !app.state::<QuitGate>().ask() {
    return;
  }
  let _ = app.emit("skaldleaf://quit-requested", ());
  let handle = app.clone();
  std::thread::spawn(move || {
    std::thread::sleep(std::time::Duration::from_secs(3));
    handle.state::<QuitGate>().release();
    handle.exit(0);
  });
}

// The second opinion (src/opinion.rs). The key goes straight to the Keychain and is never returned to the page.
#[tauri::command]
fn opinion_key_save(key: String) -> Result<(), String> {
  opinion::save_key(&key)
}

#[tauri::command]
fn opinion_key_present() -> bool {
  opinion::key_present()
}

#[tauri::command]
fn opinion_key_forget() -> Result<(), String> {
  opinion::forget_key()
}

#[tauri::command]
async fn opinion_ask(pitch: opinion::Pitch) -> Result<opinion::Opinion, String> {
  tauri::async_runtime::spawn_blocking(move || {
    let key = opinion::load_key()?;
    opinion::ask(&key, &pitch)
  })
  .await
  .map_err(|_| "Offline: Skaldleaf couldn't reach Claude. Check your connection".to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .manage(VaultState::default())
    .manage(QuitGate::default())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_store::Builder::default().build())
    .invoke_handler(tauri::generate_handler![
      vault_create, vault_open, vault_close, vault_list, vault_read, vault_write, vault_exists, import_read, app_quit,
      opinion_key_save, opinion_key_present, opinion_key_forget, opinion_ask
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app, event| match event {
      // Closing the window or quitting (Cmd+Q) waits until the page has saved the draft.
      RunEvent::WindowEvent { event: WindowEvent::CloseRequested { api, .. }, .. } if app.state::<QuitGate>().hold() => {
        api.prevent_close();
        ask_page_to_save(app);
      }
      RunEvent::ExitRequested { api, .. } if app.state::<QuitGate>().hold() => {
        api.prevent_exit();
        ask_page_to_save(app);
      }
      _ => {}
    });
}
