import { useEffect, useMemo, useState } from "react";
import { getMinecraftVersionManifest, getMinecraftVersions, type MinecraftVersion, type MinecraftVersionType } from "../services/minecraftVersions";

type Filter = "all" | MinecraftVersionType;
interface MinecraftVersionPickerProps {
  compact?: boolean;
  selectedVersion?: string;
  installedVersions?: string[];
  onSelect: (version: MinecraftVersion) => void;
  onInstall?: (version: MinecraftVersion) => void;
}
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Все версии" }, { id: "release", label: "Релизы" },
  { id: "snapshot", label: "Снапшоты" }, { id: "old_beta", label: "Beta" }, { id: "old_alpha", label: "Alpha" },
];
const TYPE_LABEL: Record<MinecraftVersionType, string> = { release: "Релиз", snapshot: "Snapshot", old_beta: "Beta", old_alpha: "Alpha" };

export default function MinecraftVersionPicker({ compact = false, selectedVersion, installedVersions = [], onSelect, onInstall }: MinecraftVersionPickerProps) {
  const [versions, setVersions] = useState<MinecraftVersion[]>([]);
  const [latest, setLatest] = useState<{ release: string; snapshot: string } | null>(null);
  const [filter, setFilter] = useState<Filter>("release");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function loadVersions(forceRefresh = false) {
    setLoading(true); setError("");
    try {
      const manifest = await getMinecraftVersionManifest(forceRefresh);
      setVersions(await getMinecraftVersions()); setLatest(manifest.latest);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось загрузить версии Minecraft."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void loadVersions(); }, []);
  useEffect(() => {
    const refresh = () => { void loadVersions(true); };
    window.addEventListener("kafen-refresh-versions", refresh);
    return () => window.removeEventListener("kafen-refresh-versions", refresh);
  }, []);
  const visibleVersions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return versions.filter(v => (filter === "all" || v.type === filter) && (!normalized || v.id.toLowerCase().includes(normalized)));
  }, [versions, filter, query]);
  const current = versions.find(v => v.id === selectedVersion);
  const selectedIsInstalled = selectedVersion ? installedVersions.includes(selectedVersion) : false;

  if (compact) return (
    <div className="legacy-version-picker">
      <select aria-label="Выбрать версию Minecraft" value={selectedVersion || ""} disabled={loading} onChange={e => {
        const version = versions.find(v => v.id === e.target.value);
        if (version) onSelect(version);
      }}>
        <option value="">{loading ? "Загрузка версий…" : "Выбери версию Minecraft"}</option>
        {visibleVersions.map(v => <option key={v.id} value={v.id}>{v.id} · {TYPE_LABEL[v.type]}{installedVersions.includes(v.id) ? " · установлена" : ""}</option>)}
      </select>
      <div className="legacy-version-tools">
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Поиск версии…" aria-label="Поиск версии" />
        <select value={filter} onChange={e => setFilter(e.target.value as Filter)} aria-label="Фильтр версий">{FILTERS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
      </div>
      {error && <p className="error-line">{error}</p>}
      <div className="legacy-version-meta">{current ? TYPE_LABEL[current.type] + " · " + new Date(current.releaseTime).toLocaleDateString() : latest ? "Последний релиз: " + latest.release : "Каталог Mojang"}</div>
      {onInstall && current && <button className="legacy-install-version" disabled={selectedIsInstalled || loading} onClick={() => onInstall(current)}>{selectedIsInstalled ? "Версия установлена" : "Установить выбранную версию"}</button>}
      <button className="legacy-refresh" onClick={() => void loadVersions(true)} disabled={loading}>⟳ Обновить список версий</button>
    </div>
  );
  return (
    <section className="legacy-version-picker legacy-version-picker-full" aria-label="Каталог версий Minecraft">
      <header><div><h2>Версии Minecraft</h2><p>Официальный каталог Mojang</p></div><button onClick={() => void loadVersions(true)} disabled={loading}>Обновить</button></header>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Поиск версии…" aria-label="Поиск версии Minecraft" />
      <nav>{FILTERS.map(f => <button key={f.id} className={filter === f.id ? "selected" : ""} onClick={() => setFilter(f.id)}>{f.label}</button>)}</nav>
      {loading && <p>Загружаем каталог Mojang…</p>}{error && <p className="error-line">{error}</p>}
      {!loading && !error && <div className="legacy-version-list">{visibleVersions.map(v => <button key={v.id} className={selectedVersion === v.id ? "selected" : ""} onClick={() => onSelect(v)}><strong>{v.id}</strong><small>{TYPE_LABEL[v.type]} · {installedVersions.includes(v.id) ? "Установлена" : "Не установлена"}</small></button>)}</div>}
    </section>
  );
}