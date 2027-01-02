#[cfg(not(debug_assertions))]
compile_error!("The chat review target is debug-only.");
mod accounting;
mod auth;
mod chat;
mod chat_commands;
mod companies;
use companies::State;
mod inference;
mod providers;
mod review;
mod runtime;
mod store;

#[tauri::command]
fn finish_smoke(app: tauri::AppHandle, passed: bool) {
    if std::env::var("PF_CHAT_SMOKE").as_deref() == Ok("1") {
        app.exit(if passed { 0 } else { 1 });
    }
}

fn main() -> std::process::ExitCode {
    let (_workspace, state, session) = review::setup().expect("Cannot create isolated chat workspace");
    let app = tauri::Builder::default()
        .manage(state.clone())
        .manage(session)
        .invoke_handler(tauri::generate_handler![
            finish_smoke,
            review::chat_review_mode,
            review::review_office,
            review::review_send,
            review::review_stop,
            review::review_continue,
            chat_commands::conversation,
            chat_commands::material
        ])
        .build(tauri::generate_context!())
        .expect("Cannot start chat review");
    let smoke = std::env::var("PF_CHAT_SMOKE").as_deref() == Ok("1");
    if smoke {
        let handle = app.handle().clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_secs(30));
            handle.exit(2);
        });
    }
    let code = app.run_return(|_, _| {});
    // WebView callbacks can hold the managed State past run_return on Windows.
    state.close().expect("Cannot close temporary company");
    *state.accounts.lock().expect("Account lock") =
        rusqlite::Connection::open_in_memory().expect("Cannot release temporary account");
    drop(state);
    drop(_workspace);
    if smoke {
        match code {
            0 => println!("[PASS] Native chat integration: streaming, mid-response steering and both instructions in the saved reply."),
            2 => eprintln!("[TIMEOUT] Native chat integration exceeded 30 seconds."),
            _ => eprintln!("[FAIL] Native chat integration failed (exit {code})."),
        }
    }
    std::process::ExitCode::from(code as u8)
}
