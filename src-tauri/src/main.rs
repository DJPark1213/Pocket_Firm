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
mod storage;
mod store;
mod chat_commands;
mod trial;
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

#[cfg(test)]
mod review;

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
                chat_commands::conversation,
                chat_commands::material,
                trial::chat_trial,
                trial::live_chat,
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
