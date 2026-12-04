# KAFEN Launcher — быстрый старт

## Требования
- Node.js 22 или актуальная LTS-версия и npm
- Windows 10/11 или Linux
- Для Minecraft: установленная Java подходящей версии

## Запуск
1. Скачай ZIP исходного проекта из GitHub и распакуй его.
2. Открой терминал в папке проекта.
3. Выполни `npm install`.
4. Для desktop-версии выполни `npm run dev:desktop`.

## Microsoft-вход: настройка Client ID
Для входа нужен собственный **Application (client) ID** публичного приложения Microsoft. Секрет приложения создавать и вставлять в лаунчер не нужно.

1. Открой [Microsoft Entra app registrations](https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade).
2. Создай регистрацию приложения.
3. В поддерживаемых типах учётных записей выбери вариант, который включает **Personal Microsoft accounts** (личные Microsoft-аккаунты).
4. В разделе Authentication включи поддержку public client/device code flow (параметр **Allow public client flows**, если он отображается).
5. Скопируй **Application (client) ID** — это GUID.
6. Запусти KAFEN Desktop, вставь Client ID в поле Microsoft и нажми «Войти через Microsoft».
7. KAFEN откроет официальный сайт Microsoft. Введи показанный одноразовый код и заверши вход на сайте. Пароль вводится только на сайте Microsoft.
8. После подтверждения KAFEN проверит Xbox Live, XSTS, наличие лицензии Minecraft Java и игровой профиль.

Документация Microsoft:
- [Device Code Flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-device-code)
- [Регистрация приложения](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app)

Если у аккаунта нет Xbox-профиля или лицензии Minecraft Java, вход в игровой профиль не завершится. Ограничения семейной учётной записи Microsoft/Xbox нужно решать штатными настройками аккаунта, не обходить их.

## Сборка локально
- Windows x64: `npm run build:win`
- Linux: `npm run build:linux`

## Скачать установщик из GitHub Actions
1. Открой репозиторий KAFEN Launcher на GitHub.
2. Перейди во вкладку **Actions**.
3. Открой последний успешный запуск **KAFEN desktop installers**.
4. Скачай артефакт `KAFEN-Windows` или `KAFEN-Linux`.

Артефакты Actions временные и хранятся 14 дней. Для публичного релиза используется тег вида `v0.4.3`: после успешной сборки обеих платформ GitHub Actions создаст GitHub Release с файлами установщиков.

## Запуск Minecraft
1. Запусти KAFEN Desktop и выбери версию Minecraft.
2. Нажми «Установить» и дождись завершения.
3. Установи Java подходящей версии: ориентир — Java 21 для Minecraft 1.20.5+, Java 17 для 1.18–1.20.4, Java 16 для 1.17, Java 8 для более старых версий.
4. После входа Microsoft нажми «Играть». Если не входить, можно использовать офлайн-профиль для одиночной игры.

## Безопасность и ограничения
KAFEN не просит пароль Microsoft и не использует client secret. Refresh token хранится через Electron safeStorage: в Windows используется DPAPI, в Linux нужен настроенный GNOME Keyring или KWallet. Если защищённого хранилища нет, KAFEN откажется сохранять токен; access token остаётся в памяти. Никому не отправляй одноразовый код входа, токены или данные аккаунта.

Microsoft-вход и запуск игры должны пройти end-to-end тест с Client ID проекта. Сборка установщика сама по себе не доказывает, что Minecraft успешно запустится на каждом ПК. Проверка на чистых Windows/Linux системах ещё нужна.
