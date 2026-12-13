#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod commands {
    pub mod file;
    pub mod typst_engine;
}
use commands::{file::*, typst_engine::typst_compile_source};

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Document::default())
        .invoke_handler(tauri::generate_handler![
            open_file,
            save_file,
            read_image,
            typst_compile_source
        ])
        .run(tauri::generate_context!())
        .expect("Typst Viewer startup");
}
