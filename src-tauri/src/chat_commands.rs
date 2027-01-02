use crate::{chat, companies::State};
#[tauri::command]
pub fn conversation(
    request: chat::Request,
    state: tauri::State<State>,
) -> Result<serde_json::Value, &'static str> {
    let storage = state.active()?;
    let mut db = storage.lock().map_err(|_| "storage")?;
    chat::run(&mut db, request)
}
#[tauri::command]
pub fn material(id: i64, state: tauri::State<State>) -> Result<tauri::ipc::Response, &'static str> {
    let storage = state.active()?;
    let db = storage.lock().map_err(|_| "storage")?;
    let bytes: Vec<u8> = db
        .query_row("SELECT content FROM material WHERE id=?", [id], |r| {
            r.get(0)
        })
        .map_err(|_| "storage")?;
    Ok(tauri::ipc::Response::new(bytes))
}
