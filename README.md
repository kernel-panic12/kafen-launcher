# Kafen Launcher

**Kafen Launcher** — независимый лаунчер Minecraft Java Edition для Windows 10/11 и Linux с фиолетовым интерфейсом и бесплатным базовым функционалом.

## Реализовано в desktop-версии 0.7.0 Preview

- Каталог Mojang: релизы, snapshots, старые Beta и Alpha.
- Интерфейс в стиле классических Minecraft-лаунчеров: боковая навигация, панель быстрого запуска и выбор профиля на главном экране.
- Установка клиента Minecraft, библиотек, native-файлов и ресурсов с проверкой SHA-1 официальных загрузок.
- Запуск Minecraft через Java с аргументами из метаданных версий.
- Автоматическая установка подходящей Java для Windows и Linux; проверка и выбор пути к Java.
- Отдельные профили с независимыми игровыми каталогами.
- Установка Fabric, Forge и Quilt.
- Импорт, включение, отключение и удаление JAR-модов в выбранном профиле.
- Настройка объёма памяти для Minecraft.
- Microsoft Device Code sign-in, проверка Xbox/XSTS, Minecraft Services, лицензии Java и игрового профиля (требуется Client ID публичного приложения).
- Защищённое хранение refresh token через Electron safeStorage.
- Локальный офлайн-профиль для одиночной игры.
- Прогресс установки, список установленных версий, журнал запуска и проверка обновлений.
- Сборка установщиков Windows NSIS и Linux AppImage/DEB через GitHub Actions.

## Что ещё требует проверки

- Сквозной тест Microsoft/Xbox/Minecraft-входа с зарегистрированным Client ID проекта.
- Проверка запуска игры на чистых Windows и Linux системах.
- Совместимость различных исторических версий Minecraft и соответствующих Java Runtime.
- Совместимость модов и загрузчиков на разных версиях Minecraft.
- Установка и запуск Linux-пакетов на разных дистрибутивах.
- Проверка автообновления на опубликованном GitHub Release.
- Premium-функции: backend, платежи и проверка прав пока не готовы.

## Настройка Microsoft

KAFEN — публичное desktop-приложение и не использует client secret. Для Microsoft Device Code Flow нужен Application (client) ID публичного приложения Microsoft Entra с поддержкой личных Microsoft-аккаунтов и public-client/device-code flow.

Официальные инструкции:
- [Microsoft Device Code Flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-device-code)
- [Регистрация приложения Microsoft](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app)

Для входа в Minecraft Java нужен действительный аккаунт с лицензией и игровым профилем. KAFEN не обходит семейные или иные ограничения Microsoft/Xbox.

## Сборка и загрузки

Смотри [START_HERE_RU.md](START_HERE_RU.md) для локального запуска и [BUILD_STATUS.md](BUILD_STATUS.md) для текущего статуса проверок.

Каждый push в `main` запускает desktop workflow. После успешной сборки открой GitHub → Actions → **KAFEN desktop installers** и скачай артефакт `KAFEN-Windows` или `KAFEN-Linux`. CI-артефакты временные и не являются постоянным релизом.

Публикация постоянного GitHub Release запускается тегом версии формата `v0.7.x` после успешной сборки обеих платформ.

## Безопасность и ограничения

Пароль Microsoft вводится только на официальном сайте Microsoft. KAFEN не запрашивает и не хранит пароль или client secret. Refresh token хранится через Electron safeStorage (Windows DPAPI; Linux требует GNOME Keyring или KWallet). Если защищённого хранилища нет, KAFEN не сохраняет refresh token в открытом виде. Access token остаётся в памяти. Не передавай никому коды входа и токены.

Офлайн-профиль не подтверждает владение Minecraft и предназначен для локальной одиночной игры. Для серверов с online-mode требуется действительный аккаунт с авторизацией. Успешная сборка не заменяет тестирование установки и запуска на реальных компьютерах.

## Последний выпуск

Текущая версия проекта: **Kafen Launcher 0.7.1**. Установщики публикуются после успешной сборки Windows и Linux.
