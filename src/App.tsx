import { useEffect, useState } from "react";
import MinecraftVersionPicker from "./components/MinecraftVersionPicker";
import type { MinecraftVersion } from "./services/minecraftVersions";

type Progress = { versionId: string; phase: string; percent: number; message: string };
type Account = { name: string; id: string };
type UpdateStatus = { event: string; version?: string; percent?: number; message?: string };

export default function App() {
  const [selected, setSelected] = useState<MinecraftVersion | null>(null);
  const [installed, setInstalled] = useState<string[]>([]);
  const [username, setUsername] = useState("KafenPlayer");
  const [javaPath, setJavaPath] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("Выбери версию Minecraft для установки.");
  const [error, setError] = useState("");
  const [clientId, setClientId] = useState("");
  const [account, setAccount] = useState<Account | null>(null);
  const [loginCode, setLoginCode] = useState("");
  const [loginMessage, setLoginMessage] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({ event: "idle" });
  const desktop = Boolean(window.kafen);

  async function refreshInstalled() {
    if (window.kafen) setInstalled(await window.kafen.getInstalledVersions());
  }

  useEffect(() => {
    void refreshInstalled();
    if (!window.kafen) return;
    const stopProgress = window.kafen.onProgress(setProgress);
    const stopUpdates = window.kafen.onUpdateStatus(setUpdateStatus);
    void window.kafen.getMicrosoftAccount()
      .then(setAccount)
      .catch(() => setLoginMessage("Сохранённую сессию не удалось восстановить. Войди снова."));
    return () => { stopProgress(); stopUpdates(); };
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
      await window.kafen.installVersion(version.id);
      await refreshInstalled();
      setNotice("Minecraft " + version.id + " установлен. Проверь Java и нажми «Играть».");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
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
    setLoginCode("");
    setLoginMessage("Вы вышли из Microsoft-аккаунта. Можно играть в офлайн-режиме.");
  }

  async function launch() {
    if (!window.kafen || !selected) return;
    setBusy(true);
    setError("");
    try {
      const result = await window.kafen.launchVersion({ versionId: selected.id, username, javaPath });
      setNotice("Запуск Minecraft " + result.versionId + " выполнен для " + result.username + ".");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function checkJava() {
    if (!window.kafen) return;
    const result = await window.kafen.checkJava(javaPath);
    if (result.ok) setNotice("Java найдена: " + (result.version || "версия определена"));
    else setError("Java не найдена. Установи Java Runtime подходящей версии или укажи путь к java/javaw: " + result.error);
  }

  const isInstalled = selected ? installed.includes(selected.id) : false;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">K</span><span><b>KAFEN</b><small>LAUNCHER</small></span></a>
        <span className="build-tag">{desktop ? "KAFEN 0.5.0 PREVIEW" : "WEB VERSION HUB"}</span>
      </header>
      <section className="welcome">
        <p className="eyebrow">ТВОЯ ИГРА — ТВОИ ПРАВИЛА</p>
        <h1>Выбери свою <em>версию.</em></h1>
        <p className="intro">Официальный каталог Minecraft Java Edition: от релизов 1.0 до актуальных версий, включая снапшоты и старые Beta/Alpha.</p>
      </section>
      {desktop && <section style={{margin:"18px auto",maxWidth:1180,padding:"16px 20px",border:"1px solid #8b5cf655",borderRadius:14,background:"#151020"}} aria-live="polite"><div className="eyebrow">ОБНОВЛЕНИЯ KAFEN</div><p style={{margin:"8px 0",color:"#d9c9ee"}}>{updateStatus.event==="checking"?"Проверяем наличие обновлений…":updateStatus.event==="available"?"Доступна новая версия "+(updateStatus.version||"")+".":updateStatus.event==="download-progress"?"Загрузка обновления: "+(updateStatus.percent??0)+"%":updateStatus.event==="downloaded"?"Обновление "+(updateStatus.version||"")+" загружено. Перезапусти KAFEN для установки.":updateStatus.event==="not-available"?"У тебя последняя версия KAFEN.":updateStatus.event==="error"?"Не удалось проверить/загрузить обновление: "+(updateStatus.message||"ошибка"):"KAFEN может проверять обновления и устанавливать их после подтверждения."}</p><div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button className="secondary-action" onClick={()=>void window.kafen!.checkForUpdates().catch(e=>setUpdateStatus({event:"error",message:String(e)}))}>Проверить обновления</button>{updateStatus.event==="available"&&<button className="primary-action" onClick={()=>void window.kafen!.downloadUpdate().catch(e=>setUpdateStatus({event:"error",message:String(e)}))}>Скачать обновление</button>}{updateStatus.event==="downloaded"&&<button className="primary-action" onClick={()=>void window.kafen!.installUpdate()}>Перезапустить и установить</button>}</div></section>}
      <section className="workspace">
        <MinecraftVersionPicker selectedVersion={selected?.id} installedVersions={installed} onSelect={setSelected} onInstall={install} />
        <aside className="selection-card">
          <span className="eyebrow">ВЫБРАННАЯ ВЕРСИЯ</span>
          <strong className="selected-version">{selected?.id ?? "Не выбрана"}</strong>
          <p>{selected ? "Тип: " + selected.type + " · " + new Date(selected.releaseTime).toLocaleDateString() : "Выбери версию в каталоге."}</p>

          <div className="account-panel">
            <span className="eyebrow">MICROSOFT / MINECRAFT</span>
            {account ? (
              <>
                <strong className="account-name">{account.name}</strong>
                <p className="account-state">Лицензия Minecraft Java подтверждена.</p>
                <button className="secondary-action" onClick={() => void logoutMicrosoft()}>Выйти из аккаунта</button>
              </>
            ) : (
              <>
                <label className="field-label">Client ID публичного приложения</label>
                <input className="text-field" value={clientId} onChange={e => setClientId(e.target.value.trim())} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
                <button className="secondary-action" disabled={!desktop || loginBusy || !clientId.trim()} onClick={() => void loginMicrosoft()}>
                  {loginBusy ? "Ожидаем подтверждение…" : "Войти через Microsoft"}
                </button>
                {loginCode && <div className="login-code"><small>Код для страницы Microsoft</small><strong>{loginCode}</strong></div>}
                {loginMessage && <p className="status-line">{loginMessage}</p>}
              </>
            )}
          </div>

          {!account && <>
            <label className="field-label">Имя игрока (офлайн)</label>
            <input className="text-field" value={username} maxLength={16} onChange={e => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))} placeholder="KafenPlayer" />
          </>}
          <label className="field-label">Путь к Java (необязательно)</label>
          <input className="text-field" value={javaPath} onChange={e => setJavaPath(e.target.value)} placeholder="java или полный путь к java.exe" />
          {desktop && <button className="secondary-action" onClick={() => void checkJava()}>Проверить Java</button>}
          <button className="primary-action" disabled={!desktop || !selected || !isInstalled || busy} onClick={() => void launch()}>
            {busy ? "Подожди…" : "▶ Играть"}
          </button>
          <p className="status-line">{notice}</p>
          {progress && busy && <div className="progress-wrap"><div className="progress-track"><div className="progress-fill" style={{width: progress.percent + "%"}} /></div><small>{progress.percent}% · {progress.message}</small></div>}
          {error && <p className="error-line" role="alert">{error}</p>}
          {!desktop && <div className="selection-note">Для установки и запуска открой desktop-сборку KAFEN. В браузере доступен только каталог.</div>}
          <div className="selection-note">Вход через Microsoft проверяет профиль и лицензию Minecraft Java. Если не входить, останется офлайн-режим для одиночной игры.</div>
        </aside>
      </section>
      <footer>© KAFEN Launcher · Независимый проект · Minecraft is a Mojang property.</footer>
    </main>
  );
}
