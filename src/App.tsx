import { useEffect, useRef, useState } from "react";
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
  const microsoftPollTimer = useRef<number | null>(null);
  const desktop = Boolean(window.kafen);

  async function refreshInstalled() {
    if (window.kafen) setInstalled(await window.kafen.getInstalledVersions(profileId));
  }

  useEffect(() => {
    if (!window.kafen) { setSettingsLoaded(true); return; }
    let active = true;
    void window.kafen.getSettings().then(settings => {
      if (!active) return;
      setUsername(settings.username); setJavaPath(settings.javaPath); setMemoryMb(settings.memoryMb);
      setClientId(settings.clientId); setLoaderType(settings.loaderType); setSettingsLoaded(true);
    }).catch(e => { if (active) { setSettingsLoaded(true); setError("Не удалось загрузить настройки: " + String(e)); } });
    void window.kafen.getProfiles().then(value => { if (active) setProfiles(value); }).catch(e => { if (active) setError(String(e)); });
    void Promise.all([
      window.kafen.getMicrosoftAccount().catch(() => null),
      window.kafen.getElyAccount().catch(() => null),
    ]).then(([microsoft, ely]) => {
      if (!active) return;
      setAccount(microsoft); setElyAccount(ely);
      if (microsoft) setAuthMode("microsoft");
      else if (ely) setAuthMode("ely");
    });
    const stopProgress = window.kafen.onProgress(setProgress);
    const stopUpdates = window.kafen.onUpdateStatus(setUpdateStatus);
    return () => { active = false; stopProgress(); stopUpdates(); if (microsoftPollTimer.current !== null) window.clearTimeout(microsoftPollTimer.current); };
  }, []);

  useEffect(() => {
    if (!window.kafen) return;
    void refreshInstalled().catch(e => setError(String(e)));
    void window.kafen.getMods(profileId).then(setMods).catch(e => setError(String(e)));
  }, [profileId]);

  useEffect(() => {
    if (!window.kafen || !settingsLoaded) return;
    void window.kafen.saveSettings({ username, javaPath, memoryMb, clientId, loaderType })
      .catch(e => setError("Не удалось сохранить настройки: " + String(e)));
  }, [username, javaPath, memoryMb, clientId, loaderType, settingsLoaded]);


  async function install(version: MinecraftVersion) {
    if (!window.kafen) {
      setError("Установка работает в приложении KAFEN для Windows/Linux. Браузерная версия — только просмотр каталога.");
      return;
    }
    setSelected(version);
    setBusy(true);
    setError("");
    setNotice("Подготавливаем установку " + version.id + "…");
    try {
      await window.kafen.installVersion({ versionId: version.id, profileId });
      await refreshInstalled();
      setNotice("Minecraft " + version.id + " установлен. Проверь Java и нажми «Играть».");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }



  async function installSelectedLoader() {
    if (!window.kafen || !selected) return;
    setLoaderBusy(true); setBusy(true); setError("");
    setNotice("Подготавливаем " + loaderType.toUpperCase() + " для Minecraft " + selected.id + "…");
    try {
      const result = await window.kafen.installLoader({ profileId, minecraftVersion: selected.id, loader: loaderType, javaPath });
      await refreshInstalled();
      setSelected({ ...selected, id: result.versionId });
      setNotice(result.loader.toUpperCase() + " " + result.loaderVersion + " установлен. Теперь можно запускать эту сборку.");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoaderBusy(false); setBusy(false); }
  }

  async function refreshMods() {
    if (window.kafen) setMods(await window.kafen.getMods(profileId));
  }

  async function importMods() {
    if (!window.kafen) return;
    setModsBusy(true); setError("");
    try {
      const result = await window.kafen.importMods(profileId);
      setMods(result.mods);
      setNotice(result.added ? "Добавлено модов: " + result.added : "Новые моды не выбраны.");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setModsBusy(false); }
  }

  async function toggleMod(mod: ModFile) {
    if (!window.kafen) return;
    setModsBusy(true); setError("");
    try { setMods(await window.kafen.toggleMod({ profileId, name: mod.name, enabled: !mod.enabled })); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setModsBusy(false); }
  }

  async function removeMod(mod: ModFile) {
    if (!window.kafen || !window.confirm("Удалить мод " + mod.name + " из профиля?")) return;
    setModsBusy(true); setError("");
    try { setMods(await window.kafen.removeMod({ profileId, name: mod.name })); setNotice("Мод удалён."); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setModsBusy(false); }
  }

  async function addProfile() {
    if (!window.kafen) return;
    setProfileBusy(true); setError("");
    try {
      const profile = await window.kafen.createProfile(newProfileName);
      setProfiles(current => [...current, profile]);
      setNewProfileName(""); setProfileId(profile.id); setSelected(null);
      setNotice("Профиль «" + profile.name + "» создан. Установи для него нужную версию Minecraft.");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setProfileBusy(false); }
  }

  async function removeProfile() {
    if (!window.kafen || profileId === "default") return;
    const profile = profiles.find(p => p.id === profileId);
    if (!profile || !window.confirm("Удалить профиль «" + profile.name + "» вместе со всеми его игровыми файлами?")) return;
    setProfileBusy(true); setError("");
    try {
      const next = await window.kafen.deleteProfile(profileId);
      setProfiles(next); setProfileId("default"); setSelected(null);
      setNotice("Профиль удалён.");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setProfileBusy(false); }
  }

  async function loginMicrosoft() {
    if (!window.kafen) return;
    setLoginBusy(true);
    setError("");
    setLoginCode("");
    setLoginMessage("Запрашиваем код у Microsoft…");
    if (microsoftPollTimer.current !== null) window.clearTimeout(microsoftPollTimer.current);
    try {
      const info = await window.kafen.startMicrosoftLogin(clientId);
      setLoginCode(info.userCode);
      setLoginMessage(info.message || "Подтверди вход в открывшемся окне.");
      const poll = async () => {
        try {
          const result = await window.kafen!.pollMicrosoftLogin();
          if (result.status === "pending") {
            microsoftPollTimer.current = window.setTimeout(poll, (result.interval || info.interval) * 1000);
            return;
          }
          microsoftPollTimer.current = null;
          if (result.status === "complete" && result.account) {
            setAccount(result.account);
            setAuthMode("microsoft");
            setLoginCode("");
            setLoginMessage("Аккаунт Minecraft подтверждён: " + result.account.name);
            setLoginBusy(false);
            return;
          }
          setLoginMessage(result.message || "Вход не завершён. Попробуй ещё раз.");
          setLoginBusy(false);
        } catch (e) {
          microsoftPollTimer.current = null;
          setError(e instanceof Error ? e.message : String(e));
          setLoginBusy(false);
        }
      };
      microsoftPollTimer.current = window.setTimeout(poll, info.interval * 1000);
    } catch (e) {
      microsoftPollTimer.current = null;
      setError(e instanceof Error ? e.message : String(e));
      setLoginBusy(false);
    }
  }

  async function logoutMicrosoft() {
    if (!window.kafen) return;
    await window.kafen.logoutMicrosoft();
    setAccount(null);
    if (authMode === "microsoft") setAuthMode("offline");
    setLoginCode("");
    setLoginMessage("Вы вышли из Microsoft-аккаунта.");
  }

  async function loginEly() {
    if (!window.kafen) return;
    setLoginBusy(true); setError(""); setLoginMessage("Проверяем аккаунт Ely.by…");
    try {
      const result = await window.kafen.loginEly({
        username: elyUsername,
        password: elyPassword,
        twoFactorCode: elyTwoFactor,
      });
      setElyAccount(result);
      setAuthMode("ely");
      setElyPassword(""); setElyTwoFactor(""); setElyTwoFactorRequired(false);
      setLoginMessage("Вход выполнен: " + result.name);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (message.includes("ELY_TWO_FACTOR_REQUIRED")) {
        setElyTwoFactorRequired(true);
        setLoginMessage("Для этого аккаунта включена двухфакторная защита. Введи текущий 6-значный код.");
      } else setError(message);
    } finally { setLoginBusy(false); }
  }

  async function logoutEly() {
    if (!window.kafen) return;
    await window.kafen.logoutEly();
    setElyAccount(null);
    if (authMode === "ely") setAuthMode("offline");
    setLoginMessage("Вы вышли из Ely.by.");
  }

  async function launch() {
    if (!window.kafen || !selected) return;
    setBusy(true);
    setError("");
    try {
      const result = await window.kafen.launchVersion({ versionId: selected.id, username, javaPath, profileId, memoryMb, authMode });
      setNotice("Запуск Minecraft " + result.versionId + " выполнен для " + result.username + ".");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function installJava() {
    if (!window.kafen || !selected) return;
    setJavaBusy(true); setError(""); setNotice("Подбираем Java для Minecraft " + selected.id + "…");
    try {
      const result = await window.kafen.installJava(selected.id);
      setJavaPath(result.path);
      setNotice("Java " + result.major + " готова. Путь добавлен автоматически: " + result.path);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setJavaBusy(false); }
  }

  async function checkJava() {
    if (!window.kafen) return;
    const result = await window.kafen.checkJava(javaPath);
    if (result.ok) setNotice("Java найдена: " + (result.version || "версия определена"));
    else setError("Java не найдена. Установи Java Runtime подходящей версии или укажи путь к java/javaw: " + result.error);
  }

  const isInstalled = selected ? installed.includes(selected.id) : false;
  const activeAccount = authMode === "microsoft" ? account : authMode === "ely" ? elyAccount : null;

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
            <label className="field-label">Загрузчик модов</label><select className="text-field" value={loaderType} onChange={e => setLoaderType(e.target.value as "fabric" | "forge" | "quilt")}><option value="fabric">Fabric</option><option value="forge">Forge</option><option value="quilt">Quilt</option></select>
            <button className="secondary-action" disabled={!selected || loaderBusy || busy} onClick={() => void installSelectedLoader()}>{loaderBusy ? "Устанавливаем…" : "Установить загрузчик для выбранной версии"}</button>
            <label className="field-label">Java / JRE</label><input className="text-field" value={javaPath} onChange={e => setJavaPath(e.target.value)} placeholder="Автоматический выбор Java" />
            <button className="secondary-action" onClick={() => void checkJava()}>Проверить Java</button>
            <button className="secondary-action" disabled={!selected || javaBusy || busy} onClick={() => void installJava()}>{javaBusy ? "Устанавливаем Java…" : "Установить подходящую Java"}</button>
            <label className="field-label">Память (ОЗУ): {memoryMb} МБ</label><input type="range" min="1024" max="16384" step="512" value={memoryMb} onChange={e => setMemoryMb(Number(e.target.value))} disabled={!desktop} />
            <label className="field-label">Фильтр версий</label><p className="account-state">В каталоге доступны релизы, снапшоты, Beta и Alpha.</p>
            {desktop && <>
              <button className="secondary-action" onClick={() => void window.kafen!.checkForUpdates().catch(e => setError(e instanceof Error ? e.message : String(e)))}>Проверить обновления</button>
              {updateStatus.event === "available" && <button className="primary-action" onClick={() => void window.kafen!.downloadUpdate().catch(e => setError(e instanceof Error ? e.message : String(e)))}>Скачать обновление {updateStatus.version || ""}</button>}
              {updateStatus.event === "download-progress" && <p className="status-line">Загрузка обновления: {updateStatus.percent ?? 0}%</p>}
              {updateStatus.event === "downloaded" && <button className="primary-action" onClick={() => void window.kafen!.installUpdate().catch(e => setError(e instanceof Error ? e.message : String(e)))}>Перезапустить и установить обновление</button>}
              <p className="status-line">{updateStatus.event === "available" ? "Доступно обновление " + (updateStatus.version || "") : updateStatus.event === "downloaded" ? "Обновление готово к установке." : updateStatus.event === "error" ? (updateStatus.message || "Проверка обновлений временно недоступна.") : updateStatus.event === "not-available" ? "Установлена последняя версия." : "Проверка обновлений KAFEN."}</p>
              <button className="secondary-action" onClick={() => void window.kafen!.openGameLog(profileId).catch(e => setError(String(e)))}>Открыть лог игры</button>
            </>}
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
