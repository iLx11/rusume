#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod mcp;
use serde_json::Value;
use std::{path::PathBuf, time::Duration};
use webview2_com::{
    Microsoft::Web::WebView2::Win32::{ICoreWebView2Environment6, ICoreWebView2_7},
    PrintToPdfCompletedHandler,
};
use windows::core::{Interface, HSTRING};

async fn destination(name: &str, suffix: &str) -> Option<PathBuf> {
    let file = rfd::AsyncFileDialog::new()
        .set_file_name(name)
        .add_filter(suffix, &[suffix])
        .save_file()
        .await?;
    let mut path = file.path().to_owned();
    if path.extension().is_none() {
        path.set_extension(suffix);
    }
    path.extension()?
        .eq_ignore_ascii_case(suffix)
        .then_some(path)
}

#[tauri::command]
async fn save_export(name: String, bytes: Vec<u8>) -> Result<bool, String> {
    let ext = name.rsplit('.').next().unwrap_or("");
    if !matches!(ext, "json" | "txt" | "png") {
        return Err("不支持的文件格式".into());
    }
    let Some(path) = destination(&name, ext).await else {
        return Ok(false);
    };
    tokio::fs::write(path, bytes)
        .await
        .map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
async fn save_pdf(window: tauri::WebviewWindow, name: String) -> Result<bool, String> {
    let Some(path) = destination(&name, "pdf").await else {
        return Ok(false);
    };
    print_to(window, path).await
}

async fn print_to(window: tauri::WebviewWindow, path: PathBuf) -> Result<bool, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    window
        .with_webview(move |view| {
            // WebView2 must be driven on its UI thread. Only the completion result crosses threads.
            let result = (|| -> windows::core::Result<()> {
                unsafe {
                    let browser: ICoreWebView2_7 = view.controller().CoreWebView2()?.cast()?;
                    let env: ICoreWebView2Environment6 = view.environment().cast()?;
                    let settings = env.CreatePrintSettings()?;
                    settings.SetShouldPrintBackgrounds(true)?;
                    settings.SetShouldPrintHeaderAndFooter(false)?;
                    settings.SetMarginTop(0.)?;
                    settings.SetMarginRight(0.)?;
                    settings.SetMarginBottom(0.)?;
                    settings.SetMarginLeft(0.)?;
                    settings.SetPageWidth(210. / 25.4)?;
                    settings.SetPageHeight(297. / 25.4)?;
                    let done = PrintToPdfCompletedHandler::create(Box::new(move |status, ok| {
                        let _ = tx.send(status.is_ok() && ok);
                        Ok(())
                    }));
                    browser.PrintToPdf(&HSTRING::from(path.as_os_str()), &settings, &done)
                }
            })();
            if let Err(error) = result {
                eprintln!("PDF: {error}")
            }
        })
        .map_err(|e| e.to_string())?;
    match tokio::time::timeout(Duration::from_secs(90), rx).await {
        Ok(Ok(true)) => Ok(true),
        _ => Err("未能写入 PDF，请关闭占用文件的程序，或使用打印选项".into()),
    }
}

// The CLI supplies the only permitted input path, never the webview.
struct Batch(Option<PathBuf>);

// The local controller can send one bounded editing request. There is no HTTP
// listener and the webview cannot choose either the input or the reply path.
enum Control {
    None,
    File(PathBuf),
    Stdio(Value),
}

#[tauri::command]
async fn control_input(job: tauri::State<'_, Control>) -> Result<Option<Value>, String> {
    let path = match job.inner() {
        Control::None => return Ok(None),
        Control::Stdio(value) => return Ok(Some(value.clone())),
        Control::File(path) => path,
    };
    let info = tokio::fs::symlink_metadata(path).await.map_err(|_| "无法读取编辑请求")?;
    if !info.is_file() || info.len() > 1_000_000 {
        return Err("编辑请求无效或过大".into());
    }
    let raw = tokio::fs::read(path).await.map_err(|_| "无法读取编辑请求")?;
    let value: Value = serde_json::from_slice(&raw).map_err(|_| "编辑请求格式不正确")?;
    if !value.is_object() { return Err("编辑请求格式不正确".into()); }
    Ok(Some(value))
}

#[tauri::command]
fn finish_control(app: tauri::AppHandle, job: tauri::State<'_, Control>, reply: Value) -> Result<(), String> {
    use std::{fs::OpenOptions, io::Write};
    let bytes = reply.to_string();
    let written = match job.inner() {
        Control::None => return Err("未启动本地控制".into()),
        Control::File(path) => OpenOptions::new().write(true).create_new(true)
            .open(path.with_extension("reply"))
            .and_then(|mut f| f.write_all(bytes.as_bytes())),
        Control::Stdio(_) => {
            let mut out = std::io::stdout().lock();
            out.write_all(bytes.as_bytes()).and_then(|_| out.flush())
        }
    };
    app.exit(if written.is_ok() { 0 } else { 4 });
    Ok(())
}

#[tauri::command]
fn mcp_command() -> Result<String, String> {
    std::env::current_exe().map(|p| p.to_string_lossy().into_owned()).map_err(|_| "无法获取程序路径".into())
}

#[tauri::command]
async fn export_input(job: tauri::State<'_, Batch>) -> Result<Option<String>, String> {
    let Some(path) = &job.0 else { return Ok(None) };
    if !path
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
        || tokio::fs::metadata(path)
            .await
            .map_err(|_| "无法读取备份")?
            .len()
            > 32_000_000
    {
        return Err("需要 Folio JSON 备份".into());
    }
    tokio::fs::read_to_string(path)
        .await
        .map(Some)
        .map_err(|_| "无法读取备份".into())
}

#[tauri::command]
async fn finish_export(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    job: tauri::State<'_, Batch>,
    ready: bool,
) -> Result<(), String> {
    let Some(input) = &job.0 else {
        return Err("未启动批量导出".into());
    };
    if !ready {
        app.exit(2);
        return Ok(());
    }
    let output = input.with_extension("pdf");
    if output.exists() {
        app.exit(3);
        return Ok(());
    }
    let temp = input.with_extension(format!("{}.tmp.pdf", std::process::id()));
    if temp.exists() {
        app.exit(3);
        return Ok(());
    }
    let ok = print_to(window, temp.clone()).await.is_ok()
        && tokio::fs::hard_link(&temp, &output).await.is_ok();
    let _ = tokio::fs::remove_file(temp).await;
    app.exit(if ok { 0 } else { 4 });
    Ok(())
}

fn main() {
    let args: Vec<_> = std::env::args_os().collect();
    if args.len() == 2 && args[1] == "--mcp" {
        return mcp::run();
    }
    let mut context = tauri::generate_context!();
    let control = if args.len() == 3 && args[1] == "--folio-control" {
        context.config_mut().app.windows[0].visible = false;
        Control::File(std::env::current_dir().unwrap_or_default().join(&args[2]))
    } else if args.len() == 2 && args[1] == "--folio-stdio" {
        use std::io::Read;
        context.config_mut().app.windows[0].visible = false;
        let Ok(req @ Value::Object(_)) = serde_json::from_reader(std::io::stdin().take(1_000_001)) else { return };
        Control::Stdio(req)
    } else { Control::None };
    let input = if args.len() == 3 && args[1] == "--export-pdf" {
        context.config_mut().app.windows[0].visible = false;
        Some(std::env::current_dir().unwrap_or_default().join(&args[2]))
    } else {
        None
    };
    tauri::Builder::default()
        .manage(Batch(input))
        .manage(control)
        .invoke_handler(tauri::generate_handler![
            control_input,
            finish_control,
            save_export,
            save_pdf,
            mcp_command,
            export_input,
            finish_export
        ])
        .run(context)
        .expect("Folio");
}
