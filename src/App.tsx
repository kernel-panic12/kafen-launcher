import { useEffect, useState } from "react";
import MinecraftVersionPicker from "./components/MinecraftVersionPicker";
import type { MinecraftVersion } from "./services/minecraftVersions";

type Progress = { versionId: string; phase: string; percent: number; message: string };
type Account = { name: string; id: string };
type UpdateStatus = { event: string; version?: string; percent?: number; message?: string };
type Profile = { id: string; name: string; createdAt: string };
type ModFile = { name: string; enabled: boolean; size: number };

export default function App() {
  const [selected, setSelected] = useState<MinecraftVersion | null>(null);
  const [legacyModal, setLegacyModal] = useState<"account" | "settings" | "mods" | "profiles" | null>(null);
  const [installed, setInstalled] = useState<string[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profileId, setProfileId] = useState("default");
  const [newProfileName, setNewProfileName] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [mods, setMods] = useState<ModFile[]>([]);
  const [modsBusy, setModsBusy] = useState(false);
  const [loaderType, setLoaderType] = useState<"fabric" | "forge" | "quilt">("fabric");
  const [loaderBusy, setLoaderBusy] = useState(false);
  const [username, setUsername] = useState("KafenPlayer");
  const [javaPath, setJavaPath] = useState("");
  const [memoryMb, setMemoryMb] = useState(4096);
  const [javaBusy, setJavaBusy] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("Выбери версию Minecraft для установки.");
  const [error, setError] = useState("");
  const [clientId, setClientId] = useState("");
  const [account, setAccount] = useState<Account | null>(null);
  const [elyAccount, setElyAccount] = useState<Account | null>(null);
  const [authMode, setAuthMode] = useState<"offline" | "ely" | "microsoft">("offline");
  const [elyUsername, setElyUsername] = useState("");
  const [elyPassword, setElyPassword] = useState("");
  const [elyTwoFactor, setElyTwoFactor] = useState("");
  const [elyTwoFactorRequired, setElyTwoFactorRequired] = useState(false);
  const [loginCode, setLoginCode] = useState("");
  const [loginMessage, setLoginMessage] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({ event: "idle" });
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const desktop = Boolean(window.kafen);

  async function refreshInstalled() {
    if (window.kafen) setInstalled(await window.kafen.getInstalledVersions(profileId));
  }

  useEffect(() => {
    if (!window.kafen) return;
    void window.kafen.getSettings().then(settings => {
      setUsername(settings.username); setJavaPath(settings.javaPath); setMemoryMb(settings.memoryMb);
      setClientId(settings.clientId); setLoaderType(settings.loaderType); setSettingsLoaded(true);
    }).catch(e => { setSettingsLoaded(true); setError("Не удалось загрузить настройки: " + String(e)); });
    void window.kafen.getProfiles().then(setProfiles).catch(e => setError(String(e)));
    void refreshInstalled();
    void window.kafen.getMods(profileId).then(setMods).catch(e => setError(String(e)));
    const stopProgress = window.kafen.onProgress(setProgress);
    const stopUpdates = window.kafen.onUpdateStatus(setUpdateStatus);
    void Promise.all([
      window.kafen.getMicrosoftAccount().catch(() => null),
      window.kafen.getElyAccount().catch(() => null),
    ]).then(([microsoft, ely]) => {
      setAccount(microsoft);
      setElyAccount(ely);
      if (microsoft) setAuthMode("microsoft");
      else if (ely) setAuthMode("ely");
    });
    return (
    <main className="legacy-app">
      <header className="legacy-titlebar app-titlebar">
        <a className="brand" href="#home"><span className="brand-mark"><img src="/kafen-icon.svg" alt="" /></span><span><b>Kafen</b><small>LAUNCHER</small></span></a>
        <div className="legacy-title"><span className="titlebar-dot" /> KAFEN MINECRAFT LAUNCHER <span>0.7.1</span></div>
        {desktop && <div className="window-controls">
          <button type="button" aria-label="Свернуть" onClick={() => void window.kafen!.minimizeWindow()}>−</button>
          <button type="button" aria-label="Развернуть" onClick={() => void window.kafen!.toggleMaximizeWindow()}>□</button>
          <button type="button" className="window-close" aria-label="Закрыть" onClick={() => void window.kafen!.closeWindow()}>×</button>
        </div>}
      </header>

      <section className="legacy-window" id="home">
        <aside className="legacy-play-panel">
          <div className="legacy-player">
            <span className="legacy-avatar">K</span>
            <div className="legacy-player-info">
              <small>ИГРОК</small>
              <strong>{activeAccount?.name || (authMode === "offline" ? username || "Игрок" : "Не выполнен вход")}</strong>
            </div>
            <button className="legacy-mini" title="Аккаунты" onClick={() => setLegacyModal("account")}>⌄</button>
          </div>
          <label className="legacy-label">Версия Minecraft</label>
          <MinecraftVersionPicker compact selectedVersion={selected?.id} installedVersions={installed} onSelect={setSelected} onInstall={install} />
          <div className="legacy-launch-options">
            <label><input type="checkbox" checked={false} readOnly /> Отложенный запуск</label>
            <label><input type="checkbox" checked={false} readOnly /> Обновить клиент</label>
          </div>
          <button className="legacy-play-button" disabled={!desktop || !selected || !isInstalled || busy} onClick={() => void launch()}>
            {busy ? "ЗАПУСК…" : "Запустить"}
          </button>
          <div className="legacy-toolbar">
            <button title="Информация о Kafen" onClick={() => setLegacyModal("profiles")}>ⓘ</button>
            <button title="Открыть лог игры" onClick={() => void window.kafen?.openGameLog(profileId)}>▰</button>
            <button title="Обновить список версий" onClick={() => window.dispatchEvent(new CustomEvent("kafen-refresh-versions"))}>⟳</button>
            <button title="Настройки" onClick={() => setLegacyModal("settings")}>☰</button>
          </div>
          <div className="legacy-extra-actions">
            <button onClick={() => setLegacyModal("account")}>Аккаунты</button>
            <button onClick={() => setLegacyModal("settings")}>Настройки</button>
            <button onClick={() => setLegacyModal("mods")}>Моды</button>
          </div>
        </aside>

        <section className="legacy-server-panel">
          <div className="legacy-server-heading">
            <div><small>KAFEN COMMUNITY</small><h1>Список серверов</h1><p>Выбирай сервер и запускай Minecraft в нужной версии</p></div>
            <span className="legacy-online-dot">●</span>
          </div>
          <div className="legacy-server-empty">
            <div className="legacy-empty-icon">◇</div>
            <strong>Список серверов пока пуст</strong>
            <p>Здесь будут отображаться серверы сообщества с иконками, описаниями, версиями и кнопкой подключения.</p>
            <small>Подключение к серверам из списка будет добавлено отдельно — адреса серверов не подставляются случайным образом.</small>
          </div>
          <div className="legacy-server-footer">
            <span>Версия: <b>{selected?.id || "не выбрана"}</b></span>
            <span>Профиль: <b>{profiles.find(p => p.id === profileId)?.name || "Основной"}</b></span>
            <span>{isInstalled ? "Клиент установлен" : "Клиент не установлен"}</span>
          </div>
        </section>
      </section>

      {(progress && busy) && <section className="legacy-progress"><div className="progress-track"><div className="progress-fill" style={{width: progress.percent + "%"}} /></div><span>{progress.percent}% · {progress.message}</span></section>}
      {notice && <p className="legacy-notice">{notice}</p>}
      {error && <p className="error-line legacy-error" role="alert">{error}</p>}
      {!desktop && <p className="legacy-notice">Браузерная версия показывает интерфейс. Для установки и запуска используй приложение Kafen Launcher для Windows или Linux.</p>}

      {legacyModal && <div className="legacy-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setLegacyModal(null); }}>
        <section className="legacy-modal" role="dialog" aria-modal="true">
          <header><strong>{legacyModal === "account" ? "Аккаунты" : legacyModal === "settings" ? "Настройки Minecraft" : legacyModal === "mods" ? "Моды" : "Профили и информация"}</strong><button onClick={() => setLegacyModal(null)} aria-label="Закрыть">×</button></header>
          {legacyModal === "account" && <div className="legacy-modal-content">
            <div className="legacy-auth-tabs">
              <button className={authMode === "offline" ? "selected" : ""} onClick={() => setAuthMode("offline")}>Без пароля</button>
              <button className={authMode === "ely" ? "selected" : ""} onClick={() => setAuthMode("ely")}>Ely.by</button>
              <button className={authMode === "microsoft" ? "selected" : ""} onClick={() => setAuthMode("microsoft")}>Microsoft</button>
            </div>
            {authMode === "offline" && <>
              <p className="account-state">Быстрый вход по нику для одиночной игры, LAN и серверов без проверки лицензии.</p>
              <label className="field-label">Игровой ник</label><input className="text-field" value={username} maxLength={16} onChange={e => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))} placeholder="KafenPlayer" />
            </>}
            {authMode === "ely" && (elyAccount ? <>
              <strong className="account-name">{elyAccount.name}</strong><p className="account-state">Аккаунт Ely.by подключён.</p><button className="secondary-action" onClick={() => void logoutEly()}>Выйти из Ely.by</button>
            </> : <>
              <label className="field-label">Логин или E-mail Ely.by</label><input className="text-field" value={elyUsername} onChange={e => setElyUsername(e.target.value)} autoComplete="username" />
              <label className="field-label">Пароль Ely.by</label><input className="text-field" type="password" value={elyPassword} onChange={e => setElyPassword(e.target.value)} autoComplete="current-password" />
              {elyTwoFactorRequired && <><label className="field-label">Код 2FA</label><input className="text-field" inputMode="numeric" maxLength={6} value={elyTwoFactor} onChange={e => setElyTwoFactor(e.target.value.replace(/\D/g, "").slice(0, 6))} /></>}
              <button className="primary-action" disabled={!desktop || loginBusy || !elyUsername.trim() || !elyPassword} onClick={() => void loginEly()}>{loginBusy ? "Входим…" : "Войти через Ely.by"}</button>
            </>)}
            {authMode === "microsoft" && (account ? <>
              <strong className="account-name">{account.name}</strong><p className="account-state">Microsoft-аккаунт подключён.</p><button className="secondary-action" onClick={() => void logoutMicrosoft()}>Выйти из Microsoft</button>
            </> : <>
              <label className="field-label">Client ID приложения Microsoft</label><input className="text-field" value={clientId} onChange={e => setClientId(e.target.value.trim())} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
              <button className="primary-action" disabled={!desktop || loginBusy || !clientId.trim()} onClick={() => void loginMicrosoft()}>{loginBusy ? "Ожидаем подтверждение…" : "Войти через Microsoft"}</button>
              {loginCode && <div className="login-code"><small>Код подтверждения Microsoft</small><strong>{loginCode}</strong></div>}
            </>)}
            {loginMessage && <p className="status-line">{loginMessage}</p>}
          </div>}
          {legacyModal === "settings" && <div className="legacy-modal-content">
            <label className="field-label">Папка игры</label><p className="account-state">Игровые файлы хранятся в папке профиля Kafen.</p>
            <label className="field-label">Размер окна</label><div className="legacy-two-fields"><input className="text-field" value="1280" readOnly /><input className="text-field" value="720" readOnly /></div>
            <label className="field-label">Загрузчик модов</label><select className="text-field" value={loaderType} onChange={e => setLoaderType(e.target.value as "fabric" | "forge" | "quilt")}><option value="fabric">Fabric</option><option value="forge">Forge</option><option value="quilt">Quilt</option></select>
            <button className="secondary-action" disabled={!selected || loaderBusy || busy} onClick={() => void installSelectedLoader()}>{loaderBusy ? "Устанавливаем…" : "Установить загрузчик для выбранной версии"}</button>
            <label className="field-label">Java / JRE</label><input className="text-field" value={javaPath} onChange={e => setJavaPath(e.target.value)} placeholder="Автоматический выбор Java" />
            <button className="secondary-action" onClick={() => void checkJava()}>Проверить Java</button>
            <button className="secondary-action" disabled={!selected || javaBusy || busy} onClick={() => void installJava()}>{javaBusy ? "Устанавливаем Java…" : "Установить подходящую Java"}</button>
            <label className="field-label">Память (ОЗУ): {memoryMb} МБ</label><input type="range" min="1024" max="8192" step="512" value={memoryMb} onChange={e => setMemoryMb(Number(e.target.value))} disabled={!desktop} />
            <label className="field-label">Фильтр версий</label><p className="account-state">В каталоге доступны релизы, снапшоты, Beta и Alpha.</p>
            {desktop && <><button className="secondary-action" onClick={() => void window.kafen!.checkForUpdates()}>Проверить обновления</button><p className="status-line">{updateStatus.event === "available" ? "Доступно обновление " + (updateStatus.version || "") : updateStatus.event === "downloaded" ? "Обновление загружено — перезапусти лаунчер." : updateStatus.event === "error" ? "Проверка обновлений временно недоступна." : updateStatus.event === "not-available" ? "Установлена последняя версия." : "Проверка обновлений Kafen."}</p><button className="secondary-action" onClick={() => void window.kafen!.openGameLog(profileId)}>Открыть лог игры</button></>}
          </div>}
          {legacyModal === "mods" && <div className="legacy-modal-content">
            <p className="account-state">Моды профиля: {profiles.find(p => p.id === profileId)?.name || "Основной"}</p>
            <button className="primary-action" disabled={!desktop || modsBusy} onClick={() => void importMods()}>＋ Добавить .jar</button>
            {mods.length === 0 ? <p className="status-line">Моды пока не добавлены.</p> : mods.map(mod => <div className="mod-row" key={mod.name}><div className="mod-info"><strong>{mod.name}</strong><small>{(mod.size / 1048576).toFixed(2)} МБ</small></div><button className="secondary-action" onClick={() => void toggleMod(mod)}>{mod.enabled ? "Отключить" : "Включить"}</button><button className="mod-remove" onClick={() => void removeMod(mod)}>Удалить</button></div>)}
          </div>}
          {legacyModal === "profiles" && <div className="legacy-modal-content">
            <p className="account-state">Kafen Launcher · Minecraft Java launcher</p>
            <label className="field-label">Игровой профиль</label><select className="text-field" value={profileId} onChange={e => { setProfileId(e.target.value); setSelected(null); }}>{profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <div className="legacy-two-fields"><input className="text-field" value={newProfileName} onChange={e => setNewProfileName(e.target.value)} placeholder="Новый профиль" /><button className="secondary-action" disabled={!desktop || profileBusy || newProfileName.trim().length < 2} onClick={() => void addProfile()}>Создать</button></div>
            {profileId !== "default" && <button className="secondary-action" onClick={() => void removeProfile()}>Удалить профиль</button>}
            <p className="status-line">© Kafen Launcher · Независимый проект · Minecraft is a Mojang property.</p>
          </div>}
        </section>
      </div>}
    </main>
  );
}
