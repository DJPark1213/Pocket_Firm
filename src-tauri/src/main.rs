#![windows_subsystem = "windows"]
mod chat;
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
use std::sync::Mutex;
use tauri::Manager;
struct State(Mutex<rusqlite::Connection>);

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
            app.manage(State(Mutex::new(store::open_with_defaults(
                &root.join("office.db"),
                furnished,
            )?)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![office, conversation, material])
        .run(tauri::generate_context!())
        .expect("Unable to start Pocket Firm");
}
