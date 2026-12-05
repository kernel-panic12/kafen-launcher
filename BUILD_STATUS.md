# KAFEN Launcher — статус сборки

Версия исходников: **0.7.0 Preview**  
Основная desktop-ветка: Electron + React + TypeScript  
Платформы сборки: Windows x64, Linux x64

## Реализовано

- React + TypeScript + Vite UI с фиолетовой темой и адаптивной раскладкой.
- Главный экран быстрого запуска, боковая навигация и подсветка текущего раздела.
- Каталог Mojang: релизы, snapshots, старые Beta и Alpha.
- Electron desktop shell с изолированным preload bridge.
- Установка клиента, библиотек, native archives и assets из метаданных Mojang.
- SHA-1 проверка официальных файлов.
- Запуск Minecraft с аргументами, собранными из version metadata.
- Java check и автоматическая установка подходящей Java для Windows/Linux.
- Профили с отдельными игровыми каталогами.
- Установка Fabric, Forge и Quilt.
- Менеджер JAR-модов: импорт, включение, отключение и удаление.
- Настройка выделяемой памяти.
- Microsoft Device Code OAuth, Xbox Live/XSTS и Minecraft Services checks.
- Проверка entitlement и Minecraft Java profile.
- Защищённое хранение refresh token через Electron safeStorage.
- Прогресс установки, список установленных версий и локальный launch log.
- GitHub Actions для Windows NSIS и Linux AppImage/DEB.
- Страница проекта, инструкция и release center в `website/`.

## Проверки CI

- Для предыдущего коммита интерфейса 0.7.0 обе сборки завершились успешно:
  - Desktop installers: run [47465458987](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47465458987).
  - Web build: run [47465458956](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47465458956).
- Для коммита с автоматической установкой Java обе платформы собраны успешно: desktop installers run [47466790291](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47466790291) (Windows и Linux).
- Web/type-check build завершился успешно: run [47466790323](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47466790323).
- Артефакты Windows и Linux созданы; CI подтверждает упаковку на runners GitHub, но не заменяет проверку запуска Minecraft на каждом целевом компьютере.

## Linux notes

- Цели упаковки: AppImage и DEB.
- Для автоматической установки Java Linux-архив распаковывается системной утилитой `tar`; Windows использует ZIP-распаковку.
- Microsoft refresh-token storage требует GNOME Keyring или KWallet. Если защищённое хранилище недоступно, KAFEN отказывается сохранять refresh token в plaintext.
- Совместимость AppImage/DEB и запуск игры требуют ручной проверки на конкретных дистрибутивах.

## Не завершено / не подтверждено

- Сквозной Microsoft/Xbox/Minecraft sign-in с окончательным Client ID проекта.
- Запуск Minecraft на чистых Windows/Linux системах.
- Совместимость всех исторических версий и Java Runtime.
- Проверка совместимости модов с выбранными версиями и загрузчиками.
- Установка Linux-пакетов на широком наборе дистрибутивов.
- Проверка автообновления после публикации постоянного релиза.
- Premium backend, entitlement и платежи.
- Подпись production-релизов.

Microsoft family/account restrictions соблюдаются. Офлайн-профиль не является авторизацией и не предназначен для online-mode серверов.
