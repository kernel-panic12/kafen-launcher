use directories::ProjectDirs;
use eframe::egui;
use serde::Deserialize;
use sha1::{Digest, Sha1};
use std::{fs, path::PathBuf, sync::mpsc::{self, Receiver, Sender}, thread};

const MANIFEST_URL: &str = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
const PURPLE: egui::Color32 = egui::Color32::from_rgb(164, 92, 255);
const BG: egui::Color32 = egui::Color32::from_rgb(13, 10, 21);
const PANEL: egui::Color32 = egui::Color32::from_rgb(24, 19, 35);

#[derive(Clone, Deserialize)]
struct Version {
    id: String,
    url: String,
    #[serde(rename = "type")]
    kind: String,
    #[serde(default)]
    releaseTime: String,
}
#[derive(Deserialize)]
struct Manifest { versions: Vec<Version> }
#[derive(Deserialize)]
struct VersionMeta { downloads: Downloads }
#[derive(Deserialize)]
struct Downloads { client: ClientDownload }
#[derive(Deserialize)]
struct ClientDownload { url: String, sha1: String }

enum Message { Catalog(Result<Vec<Version>, String>), Install(Result<String, String>) }

struct KafenApp {
    tx: Sender<Message>,
    rx: Receiver<Message>,
    versions: Vec<Version>,
    filtered: Vec<Version>,
    selected: String,
    search: String,
    username: String,
    java_path: String,
    memory: f32,
    tab: String,
    status: String,
    busy: bool,
    guest: bool,
    show_snapshots: bool,
}
impl KafenApp {
    fn new() -> Self {
        let (tx, rx) = mpsc::channel();
        let mut app = Self {
            tx, rx, versions: Vec::new(), filtered: Vec::new(), selected: String::new(),
            search: String::new(), username: "KafenPlayer".into(), java_path: String::new(),
            memory: 4096.0, tab: "Главная".into(), status: "Подключись к каталогу Mojang, чтобы загрузить версии.".into(),
            busy: false, guest: true, show_snapshots: false,
        };
        app.refresh_catalog();
        app
    }
    fn game_dir() -> PathBuf {
        ProjectDirs::from("com", "KAFEN", "KAFEN Launcher")
            .map(|p| p.data_dir().join("game"))
            .unwrap_or_else(|| PathBuf::from("kafen-game"))
    }
    fn refresh_catalog(&mut self) {
        if self.busy { return; }
        self.busy = true;
        self.status = "Загружаем официальный каталог Minecraft…".into();
        let tx = self.tx.clone();
        thread::spawn(move || {
            let result = (|| -> anyhow::Result<Vec<Version>> {
                let manifest: Manifest = reqwest::blocking::get(MANIFEST_URL)?.error_for_status()?.json()?;
                Ok(manifest.versions)
            })().map_err(|e| e.to_string());
            let _ = tx.send(Message::Catalog(result));
        });
    }
    fn install_selected(&mut self) {
        if self.busy || self.selected.is_empty() { return; }
        let Some(version) = self.versions.iter().find(|v| v.id == self.selected).cloned() else { return; };
        self.busy = true;
        self.status = format!("Загружаем метаданные {}…", version.id);
        let tx = self.tx.clone();
        thread::spawn(move || {
            let result = (|| -> anyhow::Result<String> {
                if !version.id.chars().all(|c| c.is_ascii_alphanumeric() || "._-".contains(c)) {
                    anyhow::bail!("Недопустимый идентификатор версии");
                }
                let meta: VersionMeta = reqwest::blocking::get(&version.url)?.error_for_status()?.json()?;
                let dir = KafenApp::game_dir().join("versions").join(&version.id);
                fs::create_dir_all(&dir)?;
                let response = reqwest::blocking::get(&meta.downloads.client.url)?.error_for_status()?;
                let bytes = response.bytes()?;
                let digest = format!("{:x}", Sha1::digest(&bytes));
                if !digest.eq_ignore_ascii_case(&meta.downloads.client.sha1) {
                    anyhow::bail!("Проверка SHA-1 не пройдена. Файл не сохранён.");
                }
                fs::write(dir.join(format!("{}.jar", version.id)), &bytes)?;
                fs::write(dir.join(format!("{}.json", version.id)), serde_json::to_vec_pretty(&meta)?)?;
                Ok(format!("Клиент {} загружен и проверен. Для полноценной установки ещё нужны библиотеки, assets и runtime.", version.id))
            })().map_err(|e| e.to_string());
            let _ = tx.send(Message::Install(result));
        });
    }
    fn poll(&mut self) {
        while let Ok(message) = self.rx.try_recv() {
            self.busy = false;
            match message {
                Message::Catalog(Ok(v)) => {
                    let count = v.len();
                    self.versions = v;
                    self.apply_filter();
                    self.status = format!("Каталог Mojang загружен: {} версий.", count);
                    if self.selected.is_empty() {
                        self.selected = self.versions.iter().find(|v| v.kind == "release").map(|v| v.id.clone()).unwrap_or_default();
                    }
                }
                Message::Catalog(Err(e)) => self.status = format!("Ошибка каталога: {}", e),
                Message::Install(Ok(s)) => self.status = s,
                Message::Install(Err(e)) => self.status = format!("Ошибка установки: {}", e),
            }
        }
    }
    fn apply_filter(&mut self) {
        let q = self.search.to_lowercase();
        self.filtered = self.versions.iter()
            .filter(|v| (self.show_snapshots || v.kind == "release") && v.id.to_lowercase().contains(&q))
            .take(250).cloned().collect();
    }
}
impl eframe::App for KafenApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.poll();
        ctx.set_visuals(egui::Visuals::dark());
        let mut style = (*ctx.style()).clone();
        style.visuals.window_fill = BG;
        style.visuals.panel_fill = BG;
        style.visuals.widgets.active.bg_fill = PURPLE;
        style.visuals.widgets.hovered.bg_fill = egui::Color32::from_rgb(112, 62, 177);
        style.spacing.item_spacing = egui::vec2(10.0, 10.0);
        ctx.set_style(style);

        egui::TopBottomPanel::top("top").exact_height(62.0).show(ctx, |ui| {
            ui.horizontal_centered(|ui| {
                ui.label(egui::RichText::new("K").size(30.0).strong().color(PURPLE));
                ui.vertical(|ui| {
                    ui.label(egui::RichText::new("KAFEN").size(20.0).strong());
                    ui.label(egui::RichText::new("LAUNCHER  •  RUST EDITION").size(9.0).color(egui::Color32::GRAY));
                });
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.label(egui::RichText::new("0.8.0 PREVIEW").color(PURPLE).strong());
                    ui.label("●  Независимый проект");
                });
            });
        });
        egui::SidePanel::left("sidebar").resizable(false).exact_width(190.0).frame(egui::Frame::side_top_panel(&ctx.style()).fill(PANEL)).show(ctx, |ui| {
            ui.add_space(18.0);
            for item in ["Главная", "Версии", "Профили", "Моды", "Настройки"] {
                let selected = self.tab == item;
                let text = if selected { egui::RichText::new(format!("▌  {}", item)).strong().color(PURPLE) } else { egui::RichText::new(format!("    {}", item)).color(egui::Color32::LIGHT_GRAY) };
                if ui.add_sized([ui.available_width(), 38.0], egui::Button::new(text).fill(if selected { egui::Color32::from_rgb(44, 30, 63) } else { PANEL })).clicked() {
                    self.tab = item.into();
                }
            }
            ui.add_space(24.0);
            ui.separator();
            ui.label(egui::RichText::new("АККАУНТ").size(10.0).color(egui::Color32::GRAY));
            ui.label(if self.guest { "◉  Гостевой профиль" } else { "●  Microsoft" });
            ui.add_space(8.0);
            ui.label(egui::RichText::new("Сборка 0.8.0 • Rust").size(10.0).color(egui::Color32::GRAY));
        });
        egui::CentralPanel::default().frame(egui::Frame::central_panel(&ctx.style()).fill(BG).inner_margin(egui::Margin::same(26))).show(ctx, |ui| {
            match self.tab.as_str() {
                "Главная" => {
                    ui.label(egui::RichText::new("ДОБРО ПОЖАЛОВАТЬ В KAFEN").size(11.0).color(PURPLE).strong());
                    ui.add_space(8.0);
                    ui.heading(egui::RichText::new("Твой мир. Твои правила.").size(32.0).strong());
                    ui.label("Лаунчер Minecraft Java Edition на Rust");
                    ui.add_space(24.0);
                    egui::Frame::group(ui.style()).fill(PANEL).rounding(12.0).inner_margin(20.0).show(ui, |ui| {
                        ui.label(egui::RichText::new("ЗАПУСК ИГРЫ").size(11.0).color(PURPLE).strong());
                        ui.add_space(12.0);
                        ui.horizontal(|ui| {
                            ui.label("Версия Minecraft");
                            ui.add(egui::TextEdit::singleline(&mut self.selected).desired_width(170.0));
                            if ui.button("↻").clicked() { self.refresh_catalog(); }
                        });
                        ui.horizontal(|ui| {
                            ui.label("Игровой ник");
                            ui.add(egui::TextEdit::singleline(&mut self.username).desired_width(170.0));
                        });
                        ui.add_space(8.0);
                        ui.add_enabled(false, egui::Button::new(egui::RichText::new("▶  ИГРАТЬ").size(18.0).strong()).min_size(egui::vec2(210.0, 48.0)));
                        ui.label(egui::RichText::new("Запуск игры появится после переноса полного установщика и авторизации.").size(11.0).color(egui::Color32::GRAY));
                    });
                    ui.add_space(16.0);
                    ui.label(egui::RichText::new("СОСТОЯНИЕ").size(11.0).color(PURPLE).strong());
                    ui.label(&self.status);
                }
                "Версии" => {
                    ui.heading("Каталог Minecraft");
                    ui.label("Официальный каталог Mojang • Releases и Snapshots");
                    ui.horizontal(|ui| {
                        ui.add(egui::TextEdit::singleline(&mut self.search).hint_text("Найти версию…").desired_width(220.0));
                        if ui.checkbox(&mut self.show_snapshots, "Показывать snapshots").changed() { self.apply_filter(); }
                        if ui.button("Обновить").clicked() { self.refresh_catalog(); }
                    });
                    self.apply_filter();
                    egui::ScrollArea::vertical().max_height(380.0).show(ui, |ui| {
                        for v in self.filtered.iter().take(100) {
                            ui.horizontal(|ui| {
                                let label = format!("{}   ·   {}", v.id, v.kind.to_uppercase());
                                if ui.selectable_label(self.selected == v.id, label).clicked() { self.selected = v.id.clone(); }
                                ui.label(egui::RichText::new(&v.releaseTime).size(10.0).color(egui::Color32::GRAY));
                            });
                        }
                    });
                    if ui.button("Скачать клиент выбранной версии").clicked() { self.install_selected(); }
                    ui.label("В этой preview-сборке загружается клиентский JAR с проверкой SHA-1. Библиотеки и assets пока не устанавливаются.");
                }
                "Профили" => {
                    ui.heading("Профиль игрока");
                    ui.label("Локальный профиль для одиночной игры");
                    ui.text_edit_singleline(&mut self.username);
                    ui.label("Гостевой режим не подтверждает владение Minecraft и не подходит для online-mode серверов.");
                }
                "Моды" => {
                    ui.heading("Менеджер модов");
                    ui.label("Интеграция Fabric / Forge / Quilt и управление JAR-модами ещё переносится в Rust-ядро.");
                }
                "Настройки" => {
                    ui.heading("Настройки запуска");
                    ui.horizontal(|ui| { ui.label("Путь к Java"); ui.text_edit_singleline(&mut self.java_path); });
                    ui.add(egui::Slider::new(&mut self.memory, 1024.0..=16384.0).step_by(512.0).text("Память (МБ)"));
                    ui.label("Параметры будут применяться после реализации полного запуска Minecraft.");
                }
                _ => {}
            }
            ui.add_space(16.0);
            ui.separator();
            ui.horizontal(|ui| {
                ui.label(egui::RichText::new("KAFEN 0.8.0").color(PURPLE).strong());
                ui.label(egui::RichText::new("Это ранняя preview-сборка. Не все функции Electron-версии перенесены.").size(10.0).color(egui::Color32::GRAY));
            });
        });
        if self.busy { ctx.request_repaint_after(std::time::Duration::from_millis(100)); }
    }
}
fn main() -> eframe::Result<()> {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default().with_inner_size([1080.0, 700.0]).with_min_inner_size([820.0, 580.0]),
        ..Default::default()
    };
    eframe::run_native("KAFEN Launcher", options, Box::new(|_cc| Ok(Box::new(KafenApp::new()))))
}
