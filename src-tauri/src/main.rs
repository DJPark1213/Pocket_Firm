#![windows_subsystem = "windows"]
mod chat;
mod providers;
mod runtime;
mod store;
#[tauri::command]
fn conversation(
    request: chat::Request,
    state: tauri::State<State>,
) -> Result<serde_json::Value, &'static str> {
    let mut db = state.0.lock().map_err(|_| "storage")?;
    chat::run(&mut db, request)
}
#[tauri::command]
fn material(id: i64, state: tauri::State<State>) -> Result<tauri::ipc::Response, &'static str> {
    let db = state.0.lock().map_err(|_| "storage")?;
    let bytes: Vec<u8> = db
        .query_row("SELECT content FROM material WHERE id=?", [id], |r| {
            r.get(0)
        })
        .map_err(|_| "storage")?;
    Ok(tauri::ipc::Response::new(bytes))
}
use std::sync::{Arc, Mutex};
use tauri::Manager;
struct State(Arc<Mutex<rusqlite::Connection>>);

#[tauri::command]
async fn runtime(
    request: runtime::Request,
    state: tauri::State<'_, State>,
) -> Result<serde_json::Value, &'static str> {
    let storage = Arc::clone(&state.0);
    tauri::async_runtime::spawn_blocking(move || {
        let mut db = storage.lock().map_err(|_| "storage")?;
        runtime::run(&mut db, request)
    })
    .await
    .map_err(|_| "worker")?
}

#[tauri::command]
fn office(
    action: store::Action,
    state: tauri::State<State>,
) -> Result<serde_json::Value, &'static str> {
    let mut db = state.0.lock().map_err(|_| "storage")?;
    store::run(&mut db, action)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let root = app.path().app_local_data_dir()?;
            #[cfg(debug_assertions)]
            let root = std::env::var_os("POCKET_FIRM_TEST_DIR")
                .map(std::path::PathBuf::from)
                .unwrap_or(root);
            std::fs::create_dir_all(&root)?;
            let furnished =
                !cfg!(debug_assertions) || std::env::var_os("POCKET_FIRM_TEST_EMPTY").is_none();
            let mut db = store::open_with_defaults(&root.join("office.db"), furnished)?;
            runtime::recover(&mut db)?;
            app.manage(State(Arc::new(Mutex::new(db))));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            office,
            conversation,
            material,
            runtime,
            providers::providers
        ])
        .run(tauri::generate_context!())
        .expect("Unable to start Pocket Firm");
}
