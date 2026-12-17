#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[tauri::command]
fn supports_in_app_updates() -> bool {
    #[cfg(target_os = "windows")]
    { true }
    #[cfg(target_os = "linux")]
    { std::env::var_os("APPIMAGE").is_some() }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    { false }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![supports_in_app_updates])
        .run(tauri::generate_context!())
        .expect("Could not start ReePlay");
}
