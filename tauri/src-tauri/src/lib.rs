use serde::Serialize;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, State, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

mod desktop;

const BUILD: &str = "b260909a";
const STEAM_APP_ID: u32 = 777150;
const STEAM_IDENTITY: &str = "adventure-land-tauri-v1";
const STEAM_TICKET_WAIT_ATTEMPTS: usize = 150;
const BASE_URL: &str = "https://adventure.land/";
const COMPATIBILITY_BASE_URL: &str = "https://cloudflare.adventure.land/";
#[cfg(target_os = "macos")]
const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15 AdventureLandTauri/1.3.1";
#[cfg(target_os = "windows")]
const USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0 AdventureLandTauri/1.3.1";
#[cfg(target_os = "linux")]
const USER_AGENT: &str = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15 AdventureLandTauri/1.3.1";
#[cfg(target_os = "macos")]
const PLATFORM: &str = "darwin";
#[cfg(target_os = "windows")]
const PLATFORM: &str = "win32";
#[cfg(target_os = "linux")]
const PLATFORM: &str = "linux";
const WIN_WIDTH: f64 = 1440.0;
const WIN_HEIGHT: f64 = 922.0;

struct AppState {
    sub_counter: Mutex<u32>,
    // Process-local only. Never write the route or copy either host's storage.
    compatibility_mode: AtomicBool,
    compatibility_committed: AtomicBool,
    startup_finished: AtomicBool,
    close_main_after_creation: AtomicBool,
    steam_client: Arc<Mutex<Option<steamworks::Client>>>,
    steam_ticket: Arc<Mutex<String>>,
    steam_error: Arc<Mutex<String>>,
    steam_purchases: Arc<Mutex<HashMap<u64, bool>>>,
}

#[derive(Serialize)]
struct SteamAuthData {
    ticket: String,
    error: String,
    purchases: bool,
    steam_available: bool,
    build: &'static str,
    platform: &'static str,
}

#[derive(Serialize)]
struct SteamPurchaseAuthorization {
    ready: bool,
    authorized: bool,
}

fn compatibility_mode(state: &AppState) -> bool {
    state.compatibility_mode.load(Ordering::Relaxed)
}

fn game_url(compatibility: bool) -> String {
    let base = if compatibility {
        COMPATIBILITY_BASE_URL
    } else {
        BASE_URL
    };
    format!("{base}?buildid={BUILD}-{PLATFORM}-tauri")
}

fn session_url(mut url: tauri::Url, compatibility: bool) -> tauri::Url {
    if compatibility && is_game_url(&url) {
        // A fixed, valid DNS name; the path, query and fragment stay unchanged.
        let _ = url.set_host(Some("cloudflare.adventure.land"));
    }
    url
}

fn startup_page_finished(url: &tauri::Url, compatibility: bool, committed: bool) -> bool {
    // A canceled direct load may finish after the player chose Cloudflare.
    // WebView2 may report that cancellation using the new URL, before its content starts.
    !compatibility || (committed && url.scheme() == "https" && url.host_str() == Some("cloudflare.adventure.land"))
}

#[cfg(any(target_os = "windows", test))]
fn is_windows_loader_url(url: &tauri::Url) -> bool {
    url.as_str() == "http://tauri.localhost/loader.html"
}

fn reload_game_window(
    window: &WebviewWindow,
    selection: bool,
    compatibility: bool,
) -> Result<(), String> {
    let mut url = if selection {
        game_url(compatibility)
            .parse::<tauri::Url>()
            .map_err(|error| error.to_string())?
    } else {
        session_url(
            window.url().map_err(|error| error.to_string())?,
            compatibility,
        )
    };
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .to_string();
    url.query_pairs_mut().append_pair("tauri_reload", &nonce);
    window.navigate(url).map_err(|error| error.to_string())
}

fn is_game_url(url: &tauri::Url) -> bool {
    if url.scheme() != "https" {
        return false;
    }
    match url.host_str() {
        Some("adventure.land") => true,
        Some(host) => host.ends_with(".adventure.land"),
        None => false,
    }
}

fn is_external_url(url: &url::Url) -> bool {
    url.scheme() == "https" || url.scheme() == "mailto"
}

fn is_steam_checkout_url(url: &url::Url) -> bool {
    url.scheme() == "https"
        && matches!(
            url.host_str(),
            Some("checkout.steampowered.com") | Some("store.steampowered.com")
        )
}

#[cfg(target_os = "macos")]
fn set_macos_dock_icon() {
    use objc2::{AllocAnyThread, MainThreadMarker};
    use objc2_app_kit::{NSApplication, NSImage};
    use objc2_foundation::NSData;

    let main_thread = MainThreadMarker::new().expect("setting the macOS Dock icon off main thread");
    let data = NSData::with_bytes(include_bytes!("../icons/icon.icns"));
    let icon =
        NSImage::initWithData(NSImage::alloc(), &data).expect("decoding the macOS Dock icon");
    let app = NSApplication::sharedApplication(main_thread);
    unsafe { app.setApplicationIconImage(Some(&icon)) };
}

fn lock_string(value: &Arc<Mutex<String>>) -> String {
    value.lock().map(|value| value.clone()).unwrap_or_default()
}

fn init_steam(
    client_state: Arc<Mutex<Option<steamworks::Client>>>,
    ticket: Arc<Mutex<String>>,
    error: Arc<Mutex<String>>,
    purchases: Arc<Mutex<HashMap<u64, bool>>>,
    language: Arc<desktop::DesktopLanguage>,
) {
    match steamworks::Client::init_app(STEAM_APP_ID) {
        Ok(client) => {
            if language.cached().is_none() {
                let language_client = client.clone();
                // GetCurrentGameLanguage is optional and must never hold up the UI,
                // ticket callbacks, or game connection. Query once, off their threads.
                std::thread::spawn(move || {
                    language.steam_ready(&language_client.apps().current_game_language());
                });
            }
            if let Ok(mut value) = client_state.lock() {
                *value = Some(client.clone());
            }
            let callback_ticket = ticket.clone();
            let callback_error = error.clone();
            let callback =
                client.register_callback(move |response: steamworks::TicketForWebApiResponse| {
                    if response.result.is_ok() && response.ticket_len > 0 {
                        let length = response.ticket_len as usize;
                        if length <= response.ticket.len() {
                            if let Ok(mut value) = callback_ticket.lock() {
                                *value = hex::encode(&response.ticket[..length]);
                            }
                            if let Ok(mut value) = callback_error.lock() {
                                value.clear();
                            }
                            println!("[Tauri Steam] Web API ticket ready.");
                            return;
                        }
                    }
                    eprintln!("[Tauri Steam] Steam did not issue a Web API ticket.");
                    if let Ok(mut value) = callback_error.lock() {
                        *value = "Steam did not issue an authentication ticket.".to_string();
                    }
                });
            client
                .user()
                .authentication_session_ticket_for_webapi(STEAM_IDENTITY);
            let callback_purchases = purchases.clone();
            let purchase_callback = client.register_callback(
                move |response: steamworks::MicroTxnAuthorizationResponse| {
                    if response.app_id.0 != STEAM_APP_ID {
                        return;
                    }
                    if let Ok(mut values) = callback_purchases.lock() {
                        values.insert(response.order_id, response.authorized);
                    }
                    println!(
                        "[Tauri Steam] Purchase authorization received for order {}: {}.",
                        response.order_id, response.authorized
                    );
                },
            );

            std::thread::spawn(move || {
                let _callback = callback;
                let _purchase_callback = purchase_callback;
                loop {
                    client.run_callbacks();
                    std::thread::sleep(Duration::from_millis(50));
                }
            });
        }
        Err(_) => {
            language.steam_ready("");
            eprintln!("[Tauri Steam] Steam is unavailable.");
            if let Ok(mut value) = error.lock() {
                *value = "Steam is unavailable. Start Adventure Land through Steam.".to_string();
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{
        character_window_url, game_url, is_external_url, is_game_url, is_steam_checkout_url,
        is_windows_loader_url, session_url, startup_page_finished, BASE_URL, BUILD,
        COMPATIBILITY_BASE_URL, PLATFORM, STEAM_APP_ID, STEAM_IDENTITY,
    };
    use std::collections::HashMap;
    use std::sync::{Arc, Mutex};
    use std::time::Duration;

    #[test]
    fn windows_loader_accepts_its_bundled_page_and_rejects_dropped_destinations() {
        assert!(is_windows_loader_url(&"http://tauri.localhost/loader.html".parse().unwrap()));
        for value in [
            "file:///C:/Downloads/notes.html",
            "https://example.com/loader.html",
            "http://tauri.localhost/other.html",
            BASE_URL,
            COMPATIBILITY_BASE_URL,
        ] {
            assert!(!is_windows_loader_url(&value.parse().unwrap()), "accepted {value}");
        }
    }

    #[test]
    fn accepts_only_adventure_land_https_urls() {
        assert!(is_game_url(&"https://adventure.land/".parse().unwrap()));
        assert!(is_game_url(
            &"https://eu.adventure.land/game".parse().unwrap()
        ));
        assert!(is_game_url(
            &"https://cloudflare.adventure.land/".parse().unwrap()
        ));
        assert!(!is_game_url(&"http://adventure.land/".parse().unwrap()));
        assert!(!is_game_url(
            &"https://adventure.land.example.com/".parse().unwrap()
        ));
    }

    #[test]
    fn opens_only_safe_external_url_schemes() {
        assert!(is_external_url(
            &"https://store.steampowered.com/".parse().unwrap()
        ));
        assert!(is_external_url(
            &"mailto:hello@adventure.land".parse().unwrap()
        ));
        assert!(!is_external_url(&"http://example.com/".parse().unwrap()));
        assert!(!is_external_url(&"file:///tmp/example".parse().unwrap()));
    }

    #[test]
    fn accepts_only_steam_checkout_https_urls() {
        assert!(is_steam_checkout_url(
            &"https://checkout.steampowered.com/checkout/"
                .parse()
                .unwrap()
        ));
        assert!(is_steam_checkout_url(
            &"https://store.steampowered.com/checkout/".parse().unwrap()
        ));
        assert!(!is_steam_checkout_url(
            &"http://checkout.steampowered.com/checkout/"
                .parse()
                .unwrap()
        ));
        assert!(!is_steam_checkout_url(
            &"https://checkout.steampowered.com.example.com/"
                .parse()
                .unwrap()
        ));
    }

    #[test]
    fn session_route_preserves_direct_urls_and_character_reload_state() {
        let direct: tauri::Url = "https://adventure.land/character/MacTest/in/EU/I/?code=3#code".parse().unwrap();
        assert_eq!(session_url(direct.clone(), false), direct);
        let compatibility = session_url(direct.clone(), true);
        assert_eq!(compatibility.host_str(), Some("cloudflare.adventure.land"));
        assert_eq!(compatibility.path(), direct.path());
        assert_eq!(compatibility.query(), direct.query());
        assert_eq!(compatibility.fragment(), direct.fragment());
        assert_eq!(session_url(compatibility.clone(), true), compatibility);
        assert!(startup_page_finished(&direct, false, false));
        assert!(!startup_page_finished(&direct, true, true));
        assert!(!startup_page_finished(&compatibility, true, false));
        assert!(startup_page_finished(&compatibility, true, true));
        assert!(!startup_page_finished(&"about:blank".parse().unwrap(), true, true));
        // External URLs must not gain an Adventure Land origin through rewriting.
        let foreign = "https://example.com/path".parse().unwrap();
        assert_eq!(session_url(foreign, true).host_str(), Some("example.com"));
    }

    #[test]
    fn character_window_keeps_character_realm_and_code() {
        let url = character_window_url("https://adventure.land/character/MacTest/in/EU/PVP/?code=3", false).unwrap();
        assert_eq!(url.path(), "/character/MacTest/in/EU/PVP/");
        let query: HashMap<_, _> = url.query_pairs().collect();
        assert_eq!(query.get("code").unwrap(), "3");
        assert_eq!(query.get("buildid").unwrap(), &format!("{BUILD}-{PLATFORM}-tauri"));
        assert_eq!(tauri::Url::parse(&game_url(false)).unwrap().host_str(), Some("adventure.land"));
        assert_eq!(tauri::Url::parse(&game_url(true)).unwrap().host_str(), Some("cloudflare.adventure.land"));
        assert!(character_window_url("https://www.adventure.land/character/WindowsTest/in/US/II/", false).is_ok());
        let compatibility = character_window_url("https://adventure.land/character/MacTest/in/EU/PVP/?code=3", true).unwrap();
        assert_eq!(compatibility.host_str(), Some("cloudflare.adventure.land"));
        assert_eq!(compatibility.path(), "/character/MacTest/in/EU/PVP/");
        assert_eq!(compatibility.query_pairs().find(|(key, _)| key == "code").unwrap().1, "3");
    }

    #[test]
    fn character_window_rejects_external_and_non_game_destinations() {
        for value in [
            "http://adventure.land/character/MacTest/in/EU/I/",
            "https://example.org/character/MacTest/in/EU/I/",
            "https://adventure.land.example.org/character/MacTest/in/EU/I/",
            "https://name@adventure.land/character/MacTest/in/EU/I/",
            "https://adventure.land:444/character/MacTest/in/EU/I/",
            "file:///character/MacTest/in/EU/I/",
            "javascript:alert(1)",
            "https://adventure.land/",
            "https://adventure.land/docs",
            "https://adventure.land/character/MacTest",
            "https://adventure.land/character//in/EU/I/",
            "https://adventure.land/character/MacTest/in/EU/",
            "https://adventure.land/character/MacTest/in/EU/I/../../../../docs",
        ] {
            for compatibility in [false, true] {
                assert!(character_window_url(value, compatibility).is_err(), "accepted {value}");
            }
        }
    }

    #[test]
    #[ignore = "requires the Steam client and an account that owns Adventure Land"]
    fn receives_live_steam_web_api_ticket() {
        let client =
            steamworks::Client::init_app(STEAM_APP_ID).expect("Steam initialization failed");
        let result = Arc::new(Mutex::new(None));
        let callback_result = result.clone();
        let _callback =
            client.register_callback(move |response: steamworks::TicketForWebApiResponse| {
                if let Ok(mut value) = callback_result.lock() {
                    *value = Some(response.result.is_ok() && response.ticket_len > 0);
                }
            });
        let _ticket = client
            .user()
            .authentication_session_ticket_for_webapi(STEAM_IDENTITY);

        for _ in 0..200 {
            client.run_callbacks();
            if let Some(success) = *result.lock().expect("Steam ticket state unavailable") {
                assert!(success, "Steam rejected the Web API ticket request");
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        panic!("Steam did not return a Web API ticket within ten seconds");
    }
}

#[tauri::command]
async fn get_steam_auth(state: State<'_, AppState>) -> Result<SteamAuthData, String> {
    for _ in 0..STEAM_TICKET_WAIT_ATTEMPTS {
        if !lock_string(&state.steam_ticket).is_empty()
            || !lock_string(&state.steam_error).is_empty()
        {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    Ok(SteamAuthData {
        ticket: lock_string(&state.steam_ticket),
        error: lock_string(&state.steam_error),
        purchases: true,
        steam_available: state
            .steam_client
            .lock()
            .map(|client| client.is_some())
            .unwrap_or(false),
        build: BUILD,
        platform: PLATFORM,
    })
}

#[tauri::command]
async fn refresh_steam_auth(state: State<'_, AppState>) -> Result<SteamAuthData, String> {
    if let Ok(mut value) = state.steam_ticket.lock() {
        value.clear();
    }
    if let Ok(mut value) = state.steam_error.lock() {
        value.clear();
    }

    let client = state
        .steam_client
        .lock()
        .map_err(|_| "Steam client unavailable".to_string())?
        .clone()
        .ok_or_else(|| "Steam is unavailable. Start Adventure Land through Steam.".to_string())?;
    client
        .user()
        .authentication_session_ticket_for_webapi(STEAM_IDENTITY);
    println!("[Tauri Steam] Requested a fresh Web API ticket.");

    for _ in 0..STEAM_TICKET_WAIT_ATTEMPTS {
        if !lock_string(&state.steam_ticket).is_empty()
            || !lock_string(&state.steam_error).is_empty()
        {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    Ok(SteamAuthData {
        ticket: lock_string(&state.steam_ticket),
        error: lock_string(&state.steam_error),
        purchases: true,
        steam_available: state
            .steam_client
            .lock()
            .map(|client| client.is_some())
            .unwrap_or(false),
        build: BUILD,
        platform: PLATFORM,
    })
}

#[tauri::command]
fn get_steam_purchase_authorization(
    order_id: String,
    state: State<'_, AppState>,
) -> Result<SteamPurchaseAuthorization, String> {
    let order_id = order_id
        .parse::<u64>()
        .map_err(|_| "Invalid Steam order ID".to_string())?;
    let authorization = state
        .steam_purchases
        .lock()
        .map_err(|_| "Steam purchase state unavailable".to_string())?
        .remove(&order_id);
    Ok(SteamPurchaseAuthorization {
        ready: authorization.is_some(),
        authorized: authorization.unwrap_or(false),
    })
}

#[tauri::command]
fn reload_game(
    window: WebviewWindow,
    state: State<'_, AppState>,
    selection: bool,
) -> Result<(), String> {
    window
        .set_title("Adventure Land - Reloading")
        .map_err(|error| error.to_string())?;
    if let Err(error) = reload_game_window(&window, selection, compatibility_mode(&state)) {
        let _ = window.set_title("Adventure Land");
        return Err(error);
    }
    Ok(())
}

#[tauri::command]
async fn create_subwindow(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let url = game_url(compatibility_mode(&state))
        .parse()
        .map_err(|error: url::ParseError| error.to_string())?;
    open_subwindow(app, &state, url)
}

fn character_window_url(value: &str, compatibility: bool) -> Result<tauri::Url, String> {
    let mut url = tauri::Url::parse(value).map_err(|_| "Invalid character URL")?;
    let parts: Vec<_> = url.path().trim_end_matches('/').split('/').collect();
    if !is_game_url(&url)
        || !url.username().is_empty()
        || url.password().is_some()
        || url.port().is_some()
        || !matches!(parts.as_slice(), ["", "character", name, "in", region, server]
            if !name.is_empty() && !region.is_empty() && !server.is_empty())
    {
        return Err("Invalid character URL".to_string());
    }
    url = session_url(url, compatibility);
    url.query_pairs_mut()
        .append_pair("buildid", &format!("{BUILD}-{PLATFORM}-tauri"));
    Ok(url)
}

#[tauri::command]
async fn create_character_window(
    app: AppHandle,
    state: State<'_, AppState>,
    url: String,
) -> Result<(), String> {
    let url = character_window_url(&url, compatibility_mode(&state))?;
    open_subwindow(app, &state, url)
}

#[tauri::command]
fn enable_compatibility_mode(
    window: WebviewWindow,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    // Like page-load callbacks, this short synchronous command runs on the UI
    // thread. Reject queued clicks once the game is ready, even if closing the
    // loader has not finished. Duplicate requests must not reload the page.
    if window.label() != "loader"
        || state.startup_finished.load(Ordering::Relaxed)
        || app.get_webview_window("loader").is_none()
    {
        return Err("Compatibility mode is only available during startup".to_string());
    }
    if compatibility_mode(&state) {
        return Ok(());
    }
    let main = app
        .get_webview_window("main")
        .ok_or("Game window unavailable")?;
    let url = game_url(true)
        .parse::<tauri::Url>()
        .map_err(|error| error.to_string())?;
    state.compatibility_mode.store(true, Ordering::Relaxed);
    if let Err(error) = main.navigate(url) {
        state.compatibility_mode.store(false, Ordering::Relaxed);
        return Err(error.to_string());
    }
    println!("[Tauri] Compatibility mode enabled for this session: cloudflare.adventure.land");
    Ok(())
}

fn open_subwindow(app: AppHandle, state: &AppState, url: tauri::Url) -> Result<(), String> {
    let open_subwindows = app
        .webview_windows()
        .keys()
        .filter(|label| label.starts_with("sub-"))
        .count();
    if open_subwindows >= 4 {
        return Err("Four secondary windows are already open".to_string());
    }
    let label = {
        let mut counter = state
            .sub_counter
            .lock()
            .map_err(|_| "Window state unavailable")?;
        *counter += 1;
        format!("sub-{counter}")
    };
    WebviewWindowBuilder::new(&app, &label, tauri::WebviewUrl::External(url))
        .title("Adventure Land")
        .inner_size(WIN_WIDTH, WIN_HEIGHT)
        // Native file drops block the game's HTML5 item drops on Windows.
        .disable_drag_drop_handler()
        .user_agent(USER_AGENT)
        .on_navigation(is_game_url)
        .build()
        .map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
async fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    let parsed = url::Url::parse(&url).map_err(|_| "Invalid URL")?;
    if !is_external_url(&parsed) {
        return Err("Unsupported URL".to_string());
    }
    app.opener()
        .open_url(parsed.as_str(), None::<&str>)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn open_steam_checkout(
    app: AppHandle,
    state: State<'_, AppState>,
    url: String,
) -> Result<String, String> {
    let parsed = url::Url::parse(&url).map_err(|_| "Invalid Steam checkout URL")?;
    if !is_steam_checkout_url(&parsed) {
        return Err("Unsupported Steam checkout URL".to_string());
    }

    let client = state
        .steam_client
        .lock()
        .ok()
        .and_then(|client| client.clone());
    if let Some(client) = client {
        if client.utils().is_overlay_enabled() {
            client
                .friends()
                .activate_game_overlay_to_web_page(parsed.as_str());
            println!("[Tauri Steam] Checkout opened in the authenticated Steam overlay.");
            return Ok("overlay".to_string());
        }
    }

    app.opener()
        .open_url(parsed.as_str(), None::<&str>)
        .map_err(|error| error.to_string())?;
    println!("[Tauri Steam] Steam overlay unavailable; checkout opened in the browser.");
    Ok("browser".to_string())
}

#[tauri::command]
async fn open_devtools(window: WebviewWindow) {
    window.open_devtools();
}

#[tauri::command]
async fn toggle_fullscreen(window: WebviewWindow) -> Result<(), String> {
    let fullscreen = window.is_fullscreen().map_err(|error| error.to_string())?;
    window
        .set_fullscreen(!fullscreen)
        .map_err(|error| error.to_string())
}

#[cfg(target_os = "macos")]
fn build_menu(app: &AppHandle) -> Result<tauri::menu::Menu<tauri::Wry>, tauri::Error> {
    use tauri::menu::{MenuBuilder, MenuItem, PredefinedMenuItem, SubmenuBuilder};

    let app_menu = SubmenuBuilder::new(app, "Adventure Land")
        .item(&PredefinedMenuItem::about(app, None, None)?)
        .separator()
        .item(&PredefinedMenuItem::hide(app, None)?)
        .item(&PredefinedMenuItem::hide_others(app, None)?)
        .item(&PredefinedMenuItem::show_all(app, None)?)
        .separator()
        .item(&PredefinedMenuItem::quit(app, None)?)
        .build()?;
    let edit_menu = SubmenuBuilder::new(app, "Edit")
        .item(&PredefinedMenuItem::undo(app, None)?)
        .item(&PredefinedMenuItem::redo(app, None)?)
        .separator()
        .item(&PredefinedMenuItem::cut(app, None)?)
        .item(&PredefinedMenuItem::copy(app, None)?)
        .item(&PredefinedMenuItem::paste(app, None)?)
        .item(&PredefinedMenuItem::select_all(app, None)?)
        .build()?;
    let inspector = MenuItem::with_id(app, "inspector", "Inspector", true, None::<&str>)?;
    let reload = MenuItem::with_id(app, "reload", "Reload", true, Some("CmdOrCtrl+R"))?;
    let fullscreen = MenuItem::with_id(
        app,
        "fullscreen",
        "Toggle Full Screen",
        true,
        Some("Ctrl+CmdOrCtrl+F"),
    )?;
    let tools_menu = SubmenuBuilder::new(app, "Tools")
        .item(&inspector)
        .item(&reload)
        .separator()
        .item(&fullscreen)
        .build()?;
    MenuBuilder::new(app)
        .item(&app_menu)
        .item(&edit_menu)
        .item(&tools_menu)
        .build()
}

fn app_context() -> tauri::Context<tauri::Wry> {
    tauri::generate_context!()
}

pub fn run() {
    let steam_client = Arc::new(Mutex::new(None));
    let steam_ticket = Arc::new(Mutex::new(String::new()));
    let steam_error = Arc::new(Mutex::new(String::new()));
    let steam_purchases = Arc::new(Mutex::new(HashMap::new()));
    let state = AppState {
        sub_counter: Mutex::new(0),
        compatibility_mode: AtomicBool::new(false),
        compatibility_committed: AtomicBool::new(false),
        startup_finished: AtomicBool::new(false),
        close_main_after_creation: AtomicBool::new(false),
        steam_client: steam_client.clone(),
        steam_ticket: steam_ticket.clone(),
        steam_error: steam_error.clone(),
        steam_purchases: steam_purchases.clone(),
    };

    tauri::Builder::default()
        .manage(state)
        .on_window_event(|window, event| {
            if window.label() == "loader" && matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
                let state = window.state::<AppState>();
                // The successful handoff claims startup before it closes the loader.
                if !state.startup_finished.swap(true, Ordering::Relaxed) {
                    if let Some(main) = window.get_webview_window("main") {
                        if let Err(error) = main.destroy() {
                            eprintln!("[Tauri] Could not close the canceled game window: {error}");
                        }
                    } else {
                        // WebView2 can pump window messages while it creates the controller.
                        state.close_main_after_creation.store(true, Ordering::Relaxed);
                    }
                }
            }
        })
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .setup(move |app| {
            #[cfg(target_os = "macos")]
            set_macos_dock_icon();

            let language = Arc::new(desktop::DesktopLanguage::new(
                app.path().app_config_dir().ok().map(|path| path.join("language.txt")),
            ));
            app.manage(language.clone());
            // Steam initialization is also optional; create the windows immediately.
            std::thread::spawn(move || {
                init_steam(steam_client, steam_ticket, steam_error, steam_purchases, language);
            });

            let loader = WebviewWindowBuilder::new(app, "loader", tauri::WebviewUrl::App("loader.html".into()))
                .title("Adventure Land")
                .inner_size(WIN_WIDTH, WIN_HEIGHT)
                .visible(false)
                .resizable(false)
                .on_page_load(|window, payload| {
                    if payload.event() == tauri::webview::PageLoadEvent::Finished {
                        let _ = window.show();
                    }
                });
            // Wry 0.55 can retain Windows file-drop targets after a window closes.
            // A link or file dropped into WebView2 must leave the bundled loader on screen.
            #[cfg(target_os = "windows")]
            let loader = loader.disable_drag_drop_handler().on_navigation(is_windows_loader_url);
            let _loader = loader.build()?;

            // Linux windows share this WebContext. Configure it before the game
            // loads so CODE can import HTTP scripts, including from LAN servers.
            // This trusts all HTTP origins; TLS checks and same-origin rules stay enabled.
            #[cfg(target_os = "linux")]
            if let Err(error) = _loader.with_webview(|webview| {
                use webkit2gtk::{SecurityManagerExt, WebContextExt, WebViewExt};
                if let Some(manager) = webview.inner().context().and_then(|context| context.security_manager()) {
                    manager.register_uri_scheme_as_secure("http");
                } else {
                    eprintln!("[Tauri] HTTP scripts remain blocked: WebKit security manager unavailable");
                }
            }) {
                eprintln!("[Tauri] HTTP scripts remain blocked: {error}");
            }

            let page_load_handle = app.handle().clone();
            let main = WebviewWindowBuilder::new(
                app,
                "main",
                tauri::WebviewUrl::External(game_url(false).parse()?),
            )
            .title("Adventure Land")
            .inner_size(WIN_WIDTH, WIN_HEIGHT)
            .visible(false)
            // Native file drops block the game's HTML5 item drops on Windows.
            .disable_drag_drop_handler()
            .user_agent(USER_AGENT)
            .on_navigation(is_game_url)
            .on_page_load(move |window, payload| {
                let state = page_load_handle.state::<AppState>();
                let compatibility = compatibility_mode(&state);
                if compatibility && payload.event() == tauri::webview::PageLoadEvent::Started
                    && payload.url().host_str() == Some("cloudflare.adventure.land") {
                    state.compatibility_committed.store(true, Ordering::Relaxed);
                }
                if payload.event() == tauri::webview::PageLoadEvent::Finished {
                    if !startup_page_finished(payload.url(), compatibility, state.compatibility_committed.load(Ordering::Relaxed)) {
                        return;
                    }
                    let _ = window.set_title("Adventure Land");
                    // Only hand off the loader once. Background reloads must not
                    // raise the game window or take focus from another app.
                    if state.startup_finished.swap(true, Ordering::Relaxed) {
                        return;
                    }
                    if let Some(loader) = page_load_handle.get_webview_window("loader") {
                        let _ = loader.close();
                    }
                    if let Some(main) = page_load_handle.get_webview_window("main") {
                        let _ = main.show();
                        let _ = main.set_focus();
                    }
                }
            })
            .build()?;

            if app.state::<AppState>().close_main_after_creation.load(Ordering::Relaxed) {
                main.destroy()?;
            }

            // A second blocking GTK dialog loop can deadlock WebKitGTK on
            // Linux. Let the window manager close the client normally there.
            #[cfg(not(target_os = "linux"))]
            {
                let handle = app.handle().clone();
                main.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let description = handle
                            .state::<Arc<desktop::DesktopLanguage>>()
                            .close_confirmation();
                        let confirmed = rfd::MessageDialog::new()
                            .set_title("Adventure Land")
                            .set_description(description)
                            .set_buttons(rfd::MessageButtons::YesNo)
                            .show();
                        if confirmed == rfd::MessageDialogResult::Yes {
                            if let Some(window) = handle.get_webview_window("main") {
                                let _ = window.destroy();
                            }
                        }
                    }
                });
            }

            #[cfg(target_os = "macos")]
            {
                app.set_menu(build_menu(app.handle())?)?;
                app.on_menu_event(|app, event| {
                    if let Some(window) = app.get_webview_window("main") {
                        match event.id().as_ref() {
                            "inspector" => window.open_devtools(),
                            "reload" => {
                                let _ = window.set_title("Adventure Land - Reloading");
                                if let Err(error) = window.eval(
                                    "if(typeof tauri_graceful_reload==='function'){tauri_graceful_reload();}else{window.__TAURI__.core.invoke('reload_game',{selection:true});}",
                                ) {
                                    eprintln!("[Tauri] Reload failed: {error}");
                                    let _ = window.set_title("Adventure Land");
                                }
                            }
                            "fullscreen" => {
                                let fullscreen = window.is_fullscreen().unwrap_or(false);
                                let _ = window.set_fullscreen(!fullscreen);
                            }
                            _ => {}
                        }
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_steam_auth,
            refresh_steam_auth,
            get_steam_purchase_authorization,
            reload_game,
            create_subwindow,
            create_character_window,
            enable_compatibility_mode,
            open_external,
            open_steam_checkout,
            open_devtools,
            toggle_fullscreen,
            desktop::get_desktop_language,
            desktop::get_bundled_images,
        ])
        .run(app_context())
        .expect("error while running Adventure Land");
}
