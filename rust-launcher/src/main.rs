use directories::ProjectDirs;
use eframe::egui;
use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};
use std::{fs, path::PathBuf, sync::mpsc::{self, Receiver, Sender}, thread};

const MANIFEST_URL: &str = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
const PURPLE: egui::Color32 = egui::Color32::from_rgb(174, 105, 255);
const PURPLE_DARK: egui::Color32 = egui::Color32::from_rgb(104, 45, 170);
const BG: egui::Color32 = egui::Color32::from_rgb(15, 12, 21);
const PANEL: egui::Color32 = egui::Color32::from_rgb(27, 22, 36);
const MUTED: egui::Color32 = egui::Color32::from_rgb(151, 139, 165);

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
#[derive(Deserialize, Serialize)]
struct VersionMeta { downloads: Downloads }
#[derive(Deserialize, Serialize)]
struct Downloads { client: ClientDownload }
#[derive(Deserialize, Serialize)]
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
    show_snapshots: bool,
}
impl KafenApp {
    fn new() -> Self {
        let (tx, rx) = mpsc::channel();
        let mut app = Self {
            tx, rx, versions: Vec::new(), filtered: Vec::new(), selected: String::new(),
            search: String::new(), username: "KafenPlayer".into(), java_path: String::new(),
            memory: 4096.0, tab: "Главная".into(),
            status: "Подключаемся к официальному каталогу Minecraft…".into(),
            busy: false, show_snapshots: false,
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
        self.status = "Загружаем официальный каталог Mojang…".into();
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
        self.status = format!("Загружаем клиент Minecraft {}…", version.id);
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
                Ok(format!("Клиент {} загружен и проверен. Для запуска ещё нужны библиотеки, assets и runtime.", version.id))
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
                    self.status = format!("Официальный каталог загружен: {} версий.", count);
                    if self.selected.is_empty() {
                        self.selected = self.versions.iter().find(|v| v.kind == "release").map(|v| v.id.clone()).unwrap_or_default();
                    }
                }
                Message::Catalog(Err(e)) => self.status = format!("Не удалось загрузить каталог: {}", e),
                Message::Install(Ok(s)) => self.status = s,
                Message::Install(Err(e)) => self.status = format!("Ошибка загрузки: {}", e),
            }
        }
    }
    fn apply_filter(&mut self) {
        let q = self.search.to_lowercase();
        self.filtered = self.versions.iter()
            .filter(|v| (self.show_snapshots || v.kind == "release") && v.id.to_lowercase().contains(&q))
            .take(250).cloned().collect();
    }
    fn nav_button(ui: &mut egui::Ui, current: &str, item: &str, glyph: &str) -> bool {
        let active = current == item;
        let label = if active {
            egui::RichText::new(format!("  {}   {}", glyph, item)).strong().color(PURPLE)
        } else {
            egui::RichText::new(format!("  {}   {}", glyph, item)).color(egui::Color32::from_rgb(205, 197, 216))
        };
        ui.add_sized([ui.available_width(), 42.0],
            egui::Button::new(label).fill(if active { egui::Color32::from_rgb(54, 37, 73) } else { PANEL })
        ).clicked()
    }
    fn section_title(ui: &mut egui::Ui, eyebrow: &str, title: &str, subtitle: &str) {
        ui.label(egui::RichText::new(eyebrow).size(10.0).strong().color(PURPLE));
        ui.add_space(5.0);
        ui.heading(egui::RichText::new(title).size(27.0).strong().color(egui::Color32::WHITE));
        ui.label(egui::RichText::new(subtitle).size(12.0).color(MUTED));
    }
}
impl eframe::App for KafenApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.poll();
        ctx.set_visuals(egui::Visuals::dark());
        let mut style = (*ctx.style()).clone();
        style.visuals.window_fill = BG;
        style.visuals.panel_fill = BG;
        style.visuals.widgets.active.bg_fill = PURPLE_DARK;
        style.visuals.widgets.hovered.bg_fill = egui::Color32::from_rgb(70, 49, 91);
        style.visuals.selection.bg_fill = PURPLE_DARK;
        style.spacing.item_spacing = egui::vec2(10.0, 10.0);
        ctx.set_style(style);

        egui::TopBottomPanel::top("legacy_topbar").exact_height(58.0).frame(egui::Frame::side_top_panel(&ctx.style()).fill(egui::Color32::from_rgb(19, 15, 27))).show(ctx, |ui| {
            ui.horizontal_centered(|ui| {
                ui.add_space(7.0);
                ui.label(egui::RichText::new("K").size(30.0).strong().color(PURPLE));
                ui.vertical(|ui| {
                    ui.label(egui::RichText::new("KAFEN").size(17.0).strong().color(egui::Color32::WHITE));
                    ui.label(egui::RichText::new("MINECRAFT LAUNCHER").size(8.0).color(MUTED));
                });
                ui.separator();
                ui.label(egui::RichText::new("Главная").size(12.0).strong().color(if self.tab == "Главная" { PURPLE } else { MUTED }));
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.label(egui::RichText::new("●  RUST EDITION 0.8.0").size(10.0).strong().color(PURPLE));
                    ui.label(egui::RichText::new("Независимый проект").size(10.0).color(MUTED));
                });
            });
        });

        egui::SidePanel::left("legacy_sidebar").resizable(false).exact_width(218.0)
            .frame(egui::Frame::side_top_panel(&ctx.style()).fill(PANEL))
            .show(ctx, |ui| {
                ui.add_space(17.0);
                egui::Frame::group(ui.style()).fill(egui::Color32::from_rgb(35, 28, 46)).inner_margin(12.0).show(ui, |ui| {
                    ui.horizontal(|ui| {
                        ui.label(egui::RichText::new("◉").size(25.0).color(PURPLE));
                        ui.vertical(|ui| {
                            ui.label(egui::RichText::new(&self.username).strong().color(egui::Color32::WHITE));
                            ui.label(egui::RichText::new("Локальный профиль").size(10.0).color(MUTED));
                        });
                    });
                    ui.add_space(5.0);
                    ui.label(egui::RichText::new("Гостевой режим").size(9.0).color(MUTED));
                });
                ui.add_space(22.0);
                ui.label(egui::RichText::new("НАВИГАЦИЯ").size(9.0).strong().color(MUTED));
                ui.add_space(6.0);
                for (item, glyph) in [("Главная", "⌂"), ("Версии", "▤"), ("Профили", "◉"), ("Моды", "◇"), ("Настройки", "⚙")] {
                    if Self::nav_button(ui, &self.tab, item, glyph) { self.tab = item.into(); }
                }
                ui.with_layout(egui::Layout::bottom_up(egui::Align::Min), |ui| {
                    ui.separator();
                    ui.label(egui::RichText::new("KAFEN LAUNCHER 0.8.0").size(9.0).strong().color(PURPLE));
                    ui.label(egui::RichText::new("Minecraft Java Edition").size(9.0).color(MUTED));
                });
            });

        egui::CentralPanel::default().frame(egui::Frame::central_panel(&ctx.style()).fill(BG).inner_margin(egui::Margin::same(26))).show(ctx, |ui| {
            match self.tab.as_str() {
                "Главная" => {
                    Self::section_title(ui, "ГЛАВНАЯ", "Minecraft", "Выбери профиль и версию игры, чтобы подготовить запуск.");
                    ui.add_space(18.0);
                    egui::Frame::group(ui.style()).fill(egui::Color32::from_rgb(30, 23, 40)).inner_margin(20.0).show(ui, |ui| {
                        ui.horizontal(|ui| {
                            ui.vertical(|ui| {
                                ui.label(egui::RichText::new("ТВОЯ ИГРА НАЧИНАЕТСЯ ЗДЕСЬ").size(10.0).strong().color(PURPLE));
                                ui.add_space(4.0);
                                ui.heading(egui::RichText::new("Добро пожаловать!").size(23.0).strong());
                                ui.label(egui::RichText::new("KAFEN Launcher — твой Minecraft в одном месте.").size(11.0).color(MUTED));
                            });
                            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                                ui.label(egui::RichText::new("K").size(64.0).strong().color(PURPLE));
                            });
                        });
                    });
                    ui.add_space(18.0);
                    ui.columns(2, |cols| {
                        cols[0].label(egui::RichText::new("ВЕРСИЯ ИГРЫ").size(10.0).strong().color(MUTED));
                        cols[1].label(egui::RichText::new("ИГРОВОЙ ПРОФИЛЬ").size(10.0).strong().color(MUTED));
                        cols[0].add_space(3.0);
                        cols[1].add_space(3.0);
                        cols[0].horizontal(|ui| {
                            ui.add(egui::TextEdit::singleline(&mut self.selected).desired_width(125.0).hint_text("Например 1.21.4"));
                            if ui.button("▾").clicked() { self.tab = "Версии".into(); }
                        });
                        cols[1].add(egui::TextEdit::singleline(&mut self.username).desired_width(170.0));
                    });
                    ui.add_space(16.0);
                    egui::Frame::group(ui.style()).fill(PANEL).inner_margin(16.0).show(ui, |ui| {
                        ui.horizontal(|ui| {
                            ui.vertical(|ui| {
                                ui.label(egui::RichText::new("ГОТОВ К ИГРЕ").size(10.0).strong().color(PURPLE));
                                ui.label(egui::RichText::new(format!("Minecraft {}", if self.selected.is_empty() { "—" } else { &self.selected })).size(14.0).strong());
                            });
                            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                                ui.add_enabled(false, egui::Button::new(egui::RichText::new("▶  ИГРАТЬ").size(16.0).strong().color(egui::Color32::WHITE)).fill(PURPLE_DARK).min_size(egui::vec2(180.0, 48.0)));
                            });
                        });
                        ui.label(egui::RichText::new("Запуск игры станет доступен после переноса полного установщика, runtime и авторизации.").size(10.0).color(MUTED));
                    });
                    ui.add_space(14.0);
                    ui.label(egui::RichText::new("НОВОСТИ И СОСТОЯНИЕ").size(10.0).strong().color(PURPLE));
                    ui.label(egui::RichText::new(&self.status).size(11.0).color(MUTED));
                }
                "Версии" => {
                    Self::section_title(ui, "БИБЛИОТЕКА", "Версии Minecraft", "Официальный каталог Mojang: релизы и тестовые версии.");
                    ui.add_space(14.0);
                    ui.horizontal(|ui| {
                        ui.add(egui::TextEdit::singleline(&mut self.search).hint_text("Поиск версии…").desired_width(210.0));
                        if ui.checkbox(&mut self.show_snapshots, "Snapshots").changed() { self.apply_filter(); }
                        if ui.button("↻ Обновить").clicked() { self.refresh_catalog(); }
                    });
                    self.apply_filter();
                    ui.add_space(8.0);
                    egui::ScrollArea::vertical().max_height(340.0).show(ui, |ui| {
                        for v in self.filtered.iter().take(100) {
                            let selected = self.selected == v.id;
                            let label = format!("{}     {}     {}", if selected { "◆" } else { "◇" }, v.id, v.kind.to_uppercase());
                            if ui.selectable_label(selected, label).clicked() { self.selected = v.id.clone(); }
                        }
                    });
                    ui.add_space(8.0);
                    if ui.button("Скачать клиент выбранной версии").clicked() { self.install_selected(); }
                    ui.label(egui::RichText::new(&self.status).size(10.0).color(MUTED));
                    ui.label(egui::RichText::new("Preview загружает только client JAR. Полная установка пока не реализована.").size(10.0).color(MUTED));
                }
                "Профили" => {
                    Self::section_title(ui, "АККАУНТ", "Игровой профиль", "Локальное имя для предварительного просмотра интерфейса.");
                    ui.add_space(15.0);
                    ui.label("Имя игрока");
                    ui.add(egui::TextEdit::singleline(&mut self.username).desired_width(250.0));
                    ui.label(egui::RichText::new("Гостевой профиль не заменяет лицензию Minecraft и Microsoft-вход.").size(10.0).color(MUTED));
                }
                "Моды" => {
                    Self::section_title(ui, "МОДИФИКАЦИИ", "Моды и загрузчики", "Fabric, Forge, Quilt и управление JAR-модами.");
                    ui.add_space(15.0);
                    egui::Frame::group(ui.style()).fill(PANEL).inner_margin(18.0).show(ui, |ui| {
                        ui.label(egui::RichText::new("СКОРО В RUST EDITION").strong().color(PURPLE));
                        ui.label(egui::RichText::new("Перенос мод-менеджера и установки загрузчиков ещё не завершён.").color(MUTED));
                    });
                }
                "Настройки" => {
                    Self::section_title(ui, "ПАРАМЕТРЫ", "Настройки лаунчера", "Параметры будущего запуска Minecraft.");
                    ui.add_space(15.0);
                    ui.horizontal(|ui| { ui.label("Путь к Java"); ui.add(egui::TextEdit::singleline(&mut self.java_path).desired_width(260.0)); });
                    ui.add(egui::Slider::new(&mut self.memory, 1024.0..=16384.0).step_by(512.0).text("Оперативная память (МБ)"));
                    ui.label(egui::RichText::new("Эти параметры пока не применяются к запуску игры.").size(10.0).color(MUTED));
                }
                _ => {}
            }
            ui.add_space(12.0);
            ui.separator();
            ui.horizontal(|ui| {
                ui.label(egui::RichText::new("KAFEN").strong().color(PURPLE));
                ui.label(egui::RichText::new("0.8.0 Rust Preview  •  независимый проект").size(9.0).color(MUTED));
            });
        });
        if self.busy { ctx.request_repaint_after(std::time::Duration::from_millis(100)); }
    }
}
fn app_icon() -> Option<egui::IconData> {
    let image = image::load_from_memory(include_bytes!("../assets/kafen-icon.png")).ok()?.into_rgba8();
    let (width, height) = image.dimensions();
    Some(egui::IconData { rgba: image.into_raw(), width, height })
}
fn main() -> eframe::Result<()> {
    let mut viewport = egui::ViewportBuilder::default()
        .with_inner_size([1120.0, 740.0])
        .with_min_inner_size([900.0, 620.0]);
    if let Some(icon) = app_icon() { viewport = viewport.with_icon(std::sync::Arc::new(icon)); }
    let options = eframe::NativeOptions { viewport, ..Default::default() };
    eframe::run_native("KAFEN Launcher", options, Box::new(|_cc| Ok(Box::new(KafenApp::new()))))
}
