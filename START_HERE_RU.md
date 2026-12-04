# KAFEN Launcher — быстрый старт

## Требования
- Node.js LTS и npm
- Windows 10/11 или Linux
- Для запуска Minecraft: установленный Java Runtime подходящей версии

## Запуск интерфейса

В текущей версии каталог Minecraft загружается из официального манифеста Mojang. В нём доступны релизы, снапшоты, Beta и Alpha; поиск работает по номеру версии.

1. Распакуй исходный архив проекта.
2. Открой терминал в папке проекта.
3. Выполни `npm install`.
4. Выполни `npm run dev`.

## Запуск desktop-версии
После установки зависимостей выполни `npm run dev:desktop`.

## Сборка
- Windows: `npm run build:win` или `build-windows.bat`
- Linux: `npm run build:linux` или `./build-linux.sh`

## Microsoft OAuth
Нужен собственный Client ID публичного приложения Microsoft с корректной настройкой Device Code Flow. Не публикуй client secrets, пароли или токены. Подробности смотри в `.env.example` и документации проекта.

## Важно
Сборка, авторизация и запуск Minecraft должны быть проверены на реальных поддерживаемых системах. См. `BUILD_STATUS.md`.
