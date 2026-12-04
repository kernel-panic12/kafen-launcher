import { useState } from "react";
import MinecraftVersionPicker from "./components/MinecraftVersionPicker";
import type { MinecraftVersion } from "./services/minecraftVersions";

export default function App() {
  const [selected, setSelected] = useState<MinecraftVersion | null>(null);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">K</span><span><b>KAFEN</b><small>LAUNCHER</small></span></a>
        <span className="build-tag">VERSION HUB · PREVIEW</span>
      </header>
      <section className="welcome">
        <p className="eyebrow">ТВОЯ ИГРА — ТВОИ ПРАВИЛА</p>
        <h1>Выбери свою <em>версию.</em></h1>
        <p className="intro">Полный официальный каталог Minecraft Java Edition. От классических релизов до самых новых обновлений.</p>
      </section>
      <section className="workspace">
        <MinecraftVersionPicker selectedVersion={selected?.id} onSelect={setSelected} />
        <aside className="selection-card">
          <span className="eyebrow">ТЕКУЩИЙ ВЫБОР</span>
          <strong className="selected-version">{selected?.id ?? "Не выбрана"}</strong>
          <p>{selected ? `Тип: ${selected.type} · Дата: ${new Date(selected.releaseTime).toLocaleDateString()}` : "Нажми на любую версию в каталоге, чтобы выбрать её."}</p>
          <div className="selection-note">Выбор версии сохраняется в интерфейсе. Установка и запуск игры будут подключены к игровому ядру лаунчера отдельно.</div>
        </aside>
      </section>
      <footer>© KAFEN Launcher · Независимый проект · Minecraft is a Mojang property.</footer>
    </main>
  );
}
