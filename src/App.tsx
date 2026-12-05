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
  const [activeSection, setActiveSection] = useState("home");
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
    return () => { stopProgress(); stopUpdates(); };
  }, [profileId]);

  useEffect(() => {
    if (!window.kafen || !settingsLoaded) return;
    void window.kafen.saveSettings({ username, javaPath, memoryMb, clientId, loaderType })
      .catch(e => setError("Не удалось сохранить настройки: " + String(e)));
  }, [username, javaPath, memoryMb, clientId, loaderType, settingsLoaded]);

  useEffect(() => {
    const sectionIds = ["home", "versions", "profiles", "mods", "account", "settings"];
    const updateActiveSection = () => {
      const current = sectionIds
        .map(id => document.getElementById(id))
        .filter((element): element is HTMLElement => Boolean(element))
        .filter(element => element.getBoundingClientRect().top <= 190)
        .sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top)[0];
      if (current) setActiveSection(current.id);
    };
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("hashchange", updateActiveSection);
    updateActiveSection();
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("hashchange", updateActiveSection);
    };
  }, []);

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
    let cancelled = false;
    try {
      const info = await window.kafen.startMicrosoftLogin(clientId);
      setLoginCode(info.userCode);
      setLoginMessage(info.message || "Подтверди вход в открывшемся окне.");
      const poll = async () => {
        if (cancelled) return;
        try {
          const result = await window.kafen!.pollMicrosoftLogin();
          if (result.status === "pending") {
            if (result.interval) {
              window.setTimeout(poll, result.interval * 1000);
            } else {
              window.setTimeout(poll, info.interval * 1000);
            }
            return;
          }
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
          setError(e instanceof Error ? e.message : String(e));
          setLoginBusy(false);
        }
      };
      window.setTimeout(poll, info.interval * 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoginBusy(false);
    }
    return () => { cancelled = true; };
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
    <main className="app-shell">
      <header className="topbar app-titlebar">
        <a className="brand" href="#home"><span className="brand-mark"><img src="/kafen-icon.svg" alt="" /></span><span><b>Kafen</b><small>LAUNCHER</small></span></a>
        <div className="titlebar-center"><span className="titlebar-dot" /> MINECRAFT JAVA LAUNCHER <span className="titlebar-version">0.7.1</span></div>
        <div className="titlebar-actions">
          <span className="build-tag">{desktop ? "PREVIEW" : "WEB HUB"}</span>
          {desktop && <div className="window-controls">
            <button type="button" aria-label="Свернуть" title="Свернуть" onClick={() => void window.kafen!.minimizeWindow()}><span>−</span></button>
            <button type="button" aria-label="Развернуть" title="Развернуть" onClick={() => void window.kafen!.toggleMaximizeWindow()}><span>□</span></button>
            <button type="button" className="window-close" aria-label="Закрыть" title="Закрыть" onClick={() => void window.kafen!.closeWindow()}><span>×</span></button>
          </div>}
        </div>
      </header>
      <nav className="legacy-sidebar" aria-label="Основная навигация">
        <span className="sidebar-caption">МЕНЮ</span>
        <a className={activeSection === "home" ? "nav-link active" : "nav-link"} href="#home" onClick={() => setActiveSection("home")}>⌂ <span>Главная</span></a>
        <a className={activeSection === "versions" ? "nav-link active" : "nav-link"} href="#versions" onClick={() => setActiveSection("versions")}>▦ <span>Версии</span></a>
        <a className={activeSection === "profiles" ? "nav-link active" : "nav-link"} href="#profiles" onClick={() => setActiveSection("profiles")}>▣ <span>Сборки</span></a>
        <a className={activeSection === "mods" ? "nav-link active" : "nav-link"} href="#mods" onClick={() => setActiveSection("mods")}>✣ <span>Моды</span></a>
        <a className={activeSection === "account" ? "nav-link active" : "nav-link"} href="#account" onClick={() => setActiveSection("account")}>◉ <span>Аккаунт</span></a>
        <a className={activeSection === "settings" ? "nav-link active" : "nav-link"} href="#settings" onClick={() => setActiveSection("settings")}>⚙ <span>Настройки</span></a>
        <div className="sidebar-bottom"><span className="sidebar-caption">Kafen Client</span><small>{desktop ? "Desktop · Preview" : "Web · Preview"}</small></div>
      </nav>
      <section className="welcome" id="home">
        <p className="eyebrow">ТВОЯ ИГРА — ТВОИ ПРАВИЛА</p>
        <h1>Выбери свою <em>версию.</em></h1>
        <p className="intro">Официальный каталог Minecraft Java Edition: от релизов 1.0 до актуальных версий, включая снапшоты и старые Beta/Alpha.</p>
      </section>
      <section className="home-dashboard" aria-label="Быстрый запуск Minecraft">
        <div className="home-game-art">
          <span className="eyebrow">MINECRAFT JAVA EDITION</span>
          <h2>{selected ? selected.id : "Твой мир начинается здесь"}</h2>
          <p>{selected ? (isInstalled ? "Версия готова к запуску." : "Версия выбрана — установи её, чтобы начать игру.") : "Выбери сборку, настрой профиль и запускай игру в один клик."}</p>
          <div className="home-game-actions">
            <button className="primary-action home-play" disabled={!desktop || !selected || !isInstalled || busy} onClick={() => void launch()}>{busy ? "Подожди…" : "▶  ИГРАТЬ"}</button>
            <a className="secondary-action home-catalog" href="#versions" onClick={() => setActiveSection("versions")}>Выбрать версию</a>
          </div>
        </div>
        <aside className="home-quick-panel">
          <div className="quick-profile">
            <span className="quick-avatar">K</span>
            <div className="quick-profile-select"><small>АКТИВНЫЙ ПРОФИЛЬ</small><select value={profileId} disabled={!desktop || profileBusy} onChange={e => { setProfileId(e.target.value); setSelected(null); setError(""); }} aria-label="Быстро выбрать профиль">{profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></div>
          </div>
          <div className="quick-stat"><span>Версия</span><strong>{selected?.id || "Не выбрана"}</strong></div>
          <div className="quick-stat"><span>Состояние</span><strong>{selected ? (isInstalled ? "Установлена" : "Не установлена") : "Ожидает выбора"}</strong></div>
          <div className="quick-stat"><span>Игрок</span><strong>{activeAccount?.name || (authMode === "offline" ? username : "Не авторизован")}</strong></div>
        </aside>
      </section>
      {desktop && <section style={{margin:"18px auto",maxWidth:1180,padding:"16px 20px",border:"1px solid #8b5cf655",borderRadius:14,background:"#151020"}} aria-live="polite"><div className="eyebrow">ОБНОВЛЕНИЯ KAFEN</div><p style={{margin:"8px 0",color:"#d9c9ee"}}>{updateStatus.event==="checking"?"Проверяем наличие обновлений…":updateStatus.event==="available"?"Доступна новая версия "+(updateStatus.version||"")+".":updateStatus.event==="download-progress"?"Загрузка обновления: "+(updateStatus.percent??0)+"%":updateStatus.event==="downloaded"?"Обновление "+(updateStatus.version||"")+" загружено. Перезапусти KAFEN для установки.":updateStatus.event==="not-available"?"У тебя последняя версия KAFEN.":updateStatus.event==="error"?"Проверка обновлений временно недоступна. Ты можешь продолжать пользоваться лаунчером.":"KAFEN может проверять обновления и устанавливать их после подтверждения."}</p><div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button className="secondary-action" onClick={()=>void window.kafen!.checkForUpdates().catch(e=>setUpdateStatus({event:"error",message:String(e)}))}>Проверить обновления</button>{updateStatus.event==="available"&&<button className="primary-action" onClick={()=>void window.kafen!.downloadUpdate().catch(e=>setUpdateStatus({event:"error",message:String(e)}))}>Скачать обновление</button>}{updateStatus.event==="downloaded"&&<button className="primary-action" onClick={()=>void window.kafen!.installUpdate()}>Перезапустить и установить</button>}</div></section>}
      {desktop && <section className="profiles-panel" id="profiles">
        <div className="profiles-heading"><div><span className="eyebrow">УПРАВЛЕНИЕ СБОРКАМИ</span><h2>Профили Minecraft</h2><p>У каждого профиля свои версии, библиотеки, ресурсы и игровые файлы.</p></div><span className="profile-count">{profiles.length}/12</span></div>
        <div className="profile-controls">
          <label className="profile-select-label">Активный профиль
            <select className="text-field" value={profileId} disabled={profileBusy} onChange={e => { setProfileId(e.target.value); setSelected(null); setError(""); }}>
              {profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}{profile.id === "default" ? " · основной" : ""}</option>)}
            </select>
          </label>
          <div className="profile-create"><input className="text-field" value={newProfileName} maxLength={32} onChange={e => setNewProfileName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void addProfile(); }} placeholder="Название нового профиля" aria-label="Название нового профиля" /><button className="secondary-action" disabled={profileBusy || newProfileName.trim().length < 2 || profiles.length >= 12} onClick={() => void addProfile()}>＋ Создать</button></div>
          {profileId !== "default" && <button className="profile-delete" disabled={profileBusy} onClick={() => void removeProfile()}>Удалить профиль и его файлы</button>}
        </div>
      </section>}

      {desktop && <section className="mods-panel" id="mods">
        <div className="mods-heading"><div><span className="eyebrow">MOD MANAGER · {profiles.find(p => p.id === profileId)?.name || "ПРОФИЛЬ"}</span><h2>Моды Minecraft</h2><p>Добавляй JAR-файлы в папку mods выбранного профиля, отключай и удаляй их.</p></div><span className="profile-count">{mods.length} модов</span></div>
        <div className="mods-toolbar"><button className="primary-action" disabled={modsBusy} onClick={() => void importMods()}>＋ Добавить .jar</button><button className="secondary-action" disabled={modsBusy} onClick={() => void refreshMods()}>Обновить список</button></div>
        {mods.length === 0 ? <div className="mods-empty">Пока нет модов. Выбери JAR-файлы кнопкой «Добавить .jar».</div> :
          <div className="mods-list">{mods.map(mod => <div className="mod-row" key={mod.name}><div className="mod-info"><strong>{mod.name}</strong><small>{(mod.size / 1024 / 1024).toFixed(2)} МБ · {mod.enabled ? "Включён" : "Отключён"}</small></div><button className="secondary-action" disabled={modsBusy} onClick={() => void toggleMod(mod)}>{mod.enabled ? "Отключить" : "Включить"}</button><button className="mod-remove" disabled={modsBusy} onClick={() => void removeMod(mod)} aria-label={"Удалить " + mod.name}>Удалить</button></div>)}</div>}
        <p className="mods-note">Важно: это менеджер файлов модов. Для их запуска нужна соответствующая версия Minecraft с установленным Fabric, Forge или Quilt. Совместимость JAR-файлов автоматически пока не проверяется. После изменения модов перезапусти игру.</p>
      </section>}
      <section className="workspace" id="versions">
        <MinecraftVersionPicker selectedVersion={selected?.id} installedVersions={installed} onSelect={setSelected} onInstall={install} />
        <aside className="selection-card">
          <span className="eyebrow">ВЫБРАННАЯ ВЕРСИЯ</span>
          <strong className="selected-version">{selected?.id ?? "Не выбрана"}</strong>
          <p>{selected ? "Тип: " + selected.type + " · " + new Date(selected.releaseTime).toLocaleDateString() : "Выбери версию в каталоге."}</p>


          {desktop && <div className="loader-installer">
            <span className="eyebrow">MOD LOADERS</span>
            <label className="field-label">Загрузчик модов для выбранной версии</label>
            <div className="loader-controls">
              <select className="text-field" value={loaderType} disabled={loaderBusy || !selected} onChange={e => setLoaderType(e.target.value as "fabric" | "forge" | "quilt")}>
                <option value="fabric">Fabric (лёгкий и быстрый)</option>
                <option value="forge">Forge (широкая поддержка модов)</option>
                <option value="quilt">Quilt (экосистема Fabric)</option>
              </select>
              <button className="secondary-action" disabled={!selected || loaderBusy || busy} onClick={() => void installSelectedLoader()}>{loaderBusy ? "Устанавливаем…" : "Установить загрузчик"}</button>
            </div>
            <p className="loader-note">Устанавливается последняя стабильная версия загрузчика для выбранной версии Minecraft. Forge устанавливается официальным installer-файлом и требует Java.</p>
          </div>}

          <div className="account-panel" id="account">
            <span className="eyebrow">СПОСОБ ВХОДА В KAFEN</span>
            <div className="loader-controls" style={{margin:"12px 0",flexWrap:"wrap"}}>
              <button className={authMode === "offline" ? "primary-action" : "secondary-action"} onClick={() => setAuthMode("offline")}>Без пароля</button>
              <button className={authMode === "ely" ? "primary-action" : "secondary-action"} onClick={() => setAuthMode("ely")}>Ely.by</button>
              <button className={authMode === "microsoft" ? "primary-action" : "secondary-action"} onClick={() => setAuthMode("microsoft")}>Microsoft</button>
            </div>

            {authMode === "offline" && <>
              <strong className="account-name">Быстрый вход по нику</strong>
              <p className="account-state">Без лицензии. Подходит для одиночной игры, локальной сети и серверов без проверки лицензии. Скин не будет виден другим игрокам без дополнительной поддержки на сервере.</p>
              <label className="field-label">Игровой ник (до 16 символов)</label>
              <input className="text-field" value={username} maxLength={16} onChange={e => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))} placeholder="KafenPlayer" />
            </>}

            {authMode === "ely" && (elyAccount ? <>
              <strong className="account-name">{elyAccount.name}</strong>
              <p className="account-state">Вход через Ely.by активен. Для поддержки скинов используется authlib-injector; сервер должен поддерживать Ely.by.</p>
              <button className="secondary-action" onClick={() => void logoutEly()}>Выйти из Ely.by</button>
            </> : <>
              <strong className="account-name">Аккаунт Ely.by</strong>
              <p className="account-state">Введённые данные отправляются напрямую на официальный сервер авторизации Ely.by по HTTPS. Пароль KAFEN не сохраняет.</p>
              <label className="field-label">Логин или E-mail Ely.by</label>
              <input className="text-field" value={elyUsername} onChange={e => setElyUsername(e.target.value)} placeholder="name@example.com" autoComplete="username" />
              <label className="field-label">Пароль Ely.by</label>
              <input className="text-field" type="password" value={elyPassword} onChange={e => setElyPassword(e.target.value)} placeholder="Пароль аккаунта" autoComplete="current-password" />
              {elyTwoFactorRequired && <>
                <label className="field-label">Код двухфакторной защиты</label>
                <input className="text-field" inputMode="numeric" maxLength={6} value={elyTwoFactor} onChange={e => setElyTwoFactor(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" />
              </>}
              <button className="secondary-action" disabled={!desktop || loginBusy || !elyUsername.trim() || !elyPassword} onClick={() => void loginEly()}>{loginBusy ? "Входим…" : "Войти через Ely.by"}</button>
            </>)}

            {authMode === "microsoft" && (account ? <>
              <strong className="account-name">{account.name}</strong>
              <p className="account-state">Лицензия Minecraft Java подтверждена официальной авторизацией Microsoft.</p>
              <button className="secondary-action" onClick={() => void logoutMicrosoft()}>Выйти из Microsoft</button>
            </> : <>
              <strong className="account-name">Microsoft Account</strong>
              <p className="account-state">Официальный вход для владельцев лицензии Minecraft Java.</p>
              <label className="field-label">Client ID публичного приложения Microsoft</label>
              <input className="text-field" value={clientId} onChange={e => setClientId(e.target.value.trim())} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
              <button className="secondary-action" disabled={!desktop || loginBusy || !clientId.trim()} onClick={() => void loginMicrosoft()}>{loginBusy ? "Ожидаем подтверждение…" : "Войти через Microsoft"}</button>
              {loginCode && <div className="login-code"><small>Код для страницы Microsoft</small><strong>{loginCode}</strong></div>}
            </>)}
            {loginMessage && <p className="status-line">{loginMessage}</p>}
          </div>

          <div id="settings"><label className="field-label">Память для Minecraft: {memoryMb >= 1024 ? (memoryMb / 1024).toFixed(1) + " ГБ" : memoryMb + " МБ"}</label>          <input type="range" min="1024" max="8192" step="512" value={memoryMb} onChange={e => setMemoryMb(Number(e.target.value))} aria-label="Оперативная память для Minecraft" disabled={!desktop} />          <label className="field-label">Путь к Java (необязательно)</label>
          <input className="text-field" value={javaPath} onChange={e => setJavaPath(e.target.value)} placeholder="java или полный путь к java.exe" />
          {desktop && <>
            <button className="secondary-action" onClick={() => void checkJava()}>Проверить Java</button>
            <button className="secondary-action" disabled={!selected || javaBusy || busy} onClick={() => void installJava()}>{javaBusy ? "Устанавливаем Java…" : "↓ Установить подходящую Java автоматически"}</button>
          </>}
          </div><button className="primary-action" disabled={!desktop || !selected || !isInstalled || busy} onClick={() => void launch()}>
            {busy ? "Подожди…" : "▶ Играть"}
          </button>
          <p className="status-line">{notice}</p>
          {progress && busy && <div className="progress-wrap"><div className="progress-track"><div className="progress-fill" style={{width: progress.percent + "%"}} /></div><small>{progress.percent}% · {progress.message}</small></div>}
          {error && <p className="error-line" role="alert">{error}</p>}
          {!desktop && <div className="selection-note">Для установки и запуска открой desktop-сборку KAFEN. В браузере доступен только каталог.</div>}
          <div className="selection-note">Доступны три способа: быстрый вход без пароля, аккаунт Ely.by или официальная авторизация Microsoft.</div>
        </aside>
      </section>
      <footer>© Kafen Launcher · Независимый проект · Minecraft is a Mojang property.</footer>
    </main>
  );
}
