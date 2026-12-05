# KAFEN Launcher 0.8.0 — Rust Preview

Нативная desktop-ветка KAFEN Launcher на Rust. Интерфейс переработан в духе классических Minecraft-лаунчеров: верхняя панель, боковая навигация, карточка профиля, выбор версии и центральная панель запуска. Сохранена фирменная фиолетовая палитра сайта KAFEN.

## Сборка
Требуется Rust stable и Cargo.

- Windows: `cargo build --release`
- Linux: `cargo build --release`

На Linux могут потребоваться системные библиотеки X11/Wayland и OpenGL.

## Что работает
- Нативное окно на Rust/egui с фирменной иконкой KAFEN.
- Официальный каталог версий Mojang, поиск и фильтр snapshots.
- Загрузка client JAR выбранной версии с проверкой SHA-1.

## Ограничения preview
Полная установка Minecraft (libraries/assets/natives), запуск Java, Microsoft OAuth, Fabric/Forge/Quilt и менеджер модов пока не реализованы. Кнопка «Играть» намеренно отключена до завершения полного игрового ядра. Для полноценной игры используй предыдущую Electron-версию.
