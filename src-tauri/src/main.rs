#![cfg_attr(not(test), windows_subsystem = "windows")]
mod accounting;
mod auth;
mod chat;
mod companies;
mod execution;
mod inference;
use companies::State;
mod providers;
mod runtime;
mod store;
mod storage;
#[tauri::command]
fn conversation(
    request: chat::Request,
    state: tauri::State<State>,
) -> Result<serde_json::Value, &'static str> {
    let storage = state.active()?;
    let mut db = storage.lock().map_err(|_| "storage")?;
    chat::run(&mut db, request)
}
#[tauri::command]
fn material(id: i64, state: tauri::State<State>) -> Result<tauri::ipc::Response, &'static str> {
    let storage = state.active()?;
    let db = storage.lock().map_err(|_| "storage")?;
    let bytes: Vec<u8> = db
        .query_row("SELECT content FROM material WHERE id=?", [id], |r| {
            r.get(0)
        })
        .map_err(|_| "storage")?;
    Ok(tauri::ipc::Response::new(bytes))
}

use tauri::Manager;

#[tauri::command]
async fn runtime(
    request: runtime::Request,
    state: tauri::State<'_, State>,
) -> Result<serde_json::Value, &'static str> {
    let storage = state.active()?;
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
    let storage = state.active()?;
    let mut db = storage.lock().map_err(|_| "storage")?;
    store::run(&mut db, action)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(not(debug_assertions))]
            let isolated: Option<std::path::PathBuf> = None;
            #[cfg(debug_assertions)]
            let isolated = std::env::var_os("POCKET_FIRM_TEST_DIR").map(std::path::PathBuf::from);
            let root = match isolated {
                Some(path) => path,
                None => {
                    let path = app.path().home_dir()?.join(".pocket-firm");
                    storage::prepare(&path, &app.path().app_local_data_dir()?)?;
                    path
                }
            };
            std::fs::create_dir_all(&root)?;
            let (state, session) = State::open(root)?;
            app.manage(session);
            app.manage(state);
            Ok(())
        })
        .invoke_handler({
            let dispatch: fn(tauri::ipc::Invoke) -> bool = tauri::generate_handler![
                auth::account,
                companies::companies,
                office,
                conversation,
                material,
                runtime,
                providers::providers
            ];
            move |invoke: tauri::ipc::Invoke| {
                if invoke.message.command() != "account"
                    && !invoke.message.webview().state::<auth::Session>().unlocked()
                {
                    invoke.resolver.reject("locked");
                    return true;
                }
                dispatch(invoke)
            }
        })
        .run(tauri::generate_context!())
        .expect("Unable to start Pocket Firm");
}
