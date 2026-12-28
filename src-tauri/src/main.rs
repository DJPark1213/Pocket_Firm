#![windows_subsystem = "windows"]
mod store;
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
            app.manage(State(Mutex::new(store::open(&root.join("office.db"))?)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![office])
        .run(tauri::generate_context!())
        .expect("Unable to start Pocket Firm");
}
