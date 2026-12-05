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
- Настройка выделяемой памяти и сохранение пользовательских параметров между перезапусками.
- Корректное перенаправление stdout/stderr процесса Minecraft в журнал выбранного профиля.
- Кнопка открытия журнала последнего запуска активного профиля.
- Java version fallback для старых релизов и Java 21 для Minecraft 1.20.5+.
- Microsoft Device Code OAuth, Xbox Live/XSTS и Minecraft Services checks.
- Проверка entitlement и Minecraft Java profile.
- Защищённое хранение refresh token через Electron safeStorage.
- Прогресс установки, список установленных версий и локальный launch log.
- GitHub Actions для Windows NSIS и Linux AppImage/DEB; ручной запуск workflow может собрать и опубликовать preview-релиз с заданным тегом.
- Обновления preview-канала разрешены через electron-updater.
- Страница проекта, инструкция и release center в `website/`.

## Последние изменения

- Настройки профиля лаунчера сохраняются локально в каталоге данных пользователя; сохраняются ник, путь Java, память, Microsoft Client ID и выбранный загрузчик.
- Игровой журнал пишется через корректные pipe-потоки Node.js и открывается для активного профиля.
- Исправлено определение Java для Minecraft 1.20.5 и новее.
- Полная проверка авторизации Microsoft всё ещё требует Client ID и тестового аккаунта владельца приложения; здесь не выполнялся реальный вход.

## Проверки CI

- Для предыдущего коммита интерфейса 0.7.0 обе сборки завершились успешно:
  - Desktop installers: run [47465458987](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47465458987).
  - Web build: run [47465458956](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47465458956).
- Для коммита с автоматической установкой Java обе платформы собраны успешно: desktop installers run [47466790291](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47466790291) (Windows и Linux).
- Web/type-check build завершился успешно: run [47466790323](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47466790323).
- Артефакты Windows и Linux созданы; CI подтверждает упаковку на runners GitHub, но не заменяет проверку запуска Minecraft на каждом целевом компьютере.

- Последняя полная desktop-сборка коммита `9d03dd2` прошла успешно для Windows и Linux: [run 47468698496](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47468698496). Windows installer проверен как PE/NSIS EXE; размер около 83 МБ.
- Последняя web/type-check сборка коммита `9d03dd2` прошла успешно: [run 47468698547](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47468698547).
- Preview-релиз `v0.7.0` опубликован: [GitHub Release](https://github.com/kernel-panic12/kafen-launcher/releases/tag/v0.7.0). В релиз добавлены Windows Setup EXE, Linux AppImage и DEB, а также файлы метаданных автообновления. Публикация прошла успешно в [workflow run 47469044346](https://github.com/kernel-panic12/kafen-launcher/actions/runs/47469044346).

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
- Premium backend, entitlement и платежи (подготовлена архитектура и требования безопасности в `PREMIUM_ARCHITECTURE.md`; платный доступ пока отключён).
- Подпись production-релизов.

Microsoft family/account restrictions соблюдаются. Офлайн-профиль не является авторизацией и не предназначен для online-mode серверов.
