# KAFEN Launcher — быстрый старт

## Требования

- Node.js 22 и npm для сборки из исходников.
- Windows 10/11 или Linux x64 для desktop-сборки.
- Интернет для загрузки Minecraft, библиотек, ресурсов и Java Runtime.
- Для сетевой игры на серверах с online-mode — действительный аккаунт Minecraft Java и Microsoft-вход.

## Запуск из исходников

1. Скачай ZIP проекта с GitHub и распакуй его.
2. Открой терминал в корневой папке проекта.
3. Выполни `npm install`.
4. Для desktop-версии выполни `npm run dev:desktop`.
5. Для production-сборки используй `npm run build:win` на Windows или `npm run build:linux` на Linux.

## Первый запуск Minecraft

1. Открой KAFEN Desktop.
2. Выбери версию в каталоге и нажми «Установить».
3. Дождись загрузки клиента, библиотек и ресурсов.
4. Нажми «Играть». Если подходящая Java не найдена, KAFEN автоматически скачает и подготовит нужную версию. Java также можно проверить и установить вручную из настроек.
5. При необходимости измени объём памяти в настройках. Не выделяй игре больше памяти, чем реально доступно системе.
6. Для отдельной сборки создай профиль. Устанавливай загрузчик Fabric, Forge или Quilt под выбранную версию, затем добавляй совместимые JAR-моды в менеджере модов.

## Microsoft-вход: настройка Client ID

Для Microsoft Device Code sign-in нужен Application (client) ID публичного приложения Microsoft. Client secret не создаётся и не вводится в лаунчер.

1. Открой [Microsoft Entra app registrations](https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade).
2. Создай регистрацию приложения с поддержкой личных Microsoft-аккаунтов.
3. В Authentication включи public client/device code flow (Allow public client flows, если параметр отображается).
4. Скопируй Application (client) ID.
5. В KAFEN открой раздел «Аккаунт», вставь Client ID и нажми «Войти через Microsoft».
6. KAFEN откроет официальный сайт Microsoft. Введи одноразовый код на сайте и заверши вход там. Пароль вводится только на сайте Microsoft.
7. После подтверждения KAFEN проверит Xbox Live, XSTS, право запуска Minecraft Java и игровой профиль.

Официальные инструкции:
- [Microsoft Device Code Flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-device-code)
- [Регистрация приложения](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app)

Если у аккаунта нет Xbox-профиля или лицензии Minecraft Java, авторизованный игровой профиль не будет доступен. Семейные и другие ограничения Microsoft/Xbox нужно решать штатными настройками аккаунта.

## Скачать установщик из GitHub Actions

1. Открой [репозиторий KAFEN Launcher](https://github.com/kernel-panic12/kafen-launcher).
2. Перейди во вкладку **Actions**.
3. Открой последний успешный запуск **KAFEN desktop installers**.
4. Скачай артефакт `KAFEN-Windows` или `KAFEN-Linux`.
5. Распакуй ZIP. Внутри будут Windows installer либо Linux AppImage/DEB.

Артефакты Actions временные. Постоянные установщики будут прикрепляться к GitHub Releases после публикации соответствующего тега версии.

## Безопасность и ограничения

KAFEN не просит пароль Microsoft и не использует client secret. Refresh token хранится через Electron safeStorage: Windows использует DPAPI, Linux требует GNOME Keyring или KWallet. Если защищённого хранилища нет, KAFEN не сохраняет refresh token в открытом виде. Не отправляй никому одноразовый код, токены или данные аккаунта.

Офлайн-профиль предназначен для локальной одиночной игры и не подтверждает владение Minecraft. Для online-mode серверов требуется действительная авторизация. Сборка установщика сама по себе не доказывает, что Minecraft запустится на каждом ПК. Microsoft-вход, запуск игры и Linux-пакеты ещё требуют практического тестирования на разных системах.
