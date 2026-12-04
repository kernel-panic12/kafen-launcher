import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  getMinecraftVersionManifest,
  getMinecraftVersions,
  type MinecraftVersion,
  type MinecraftVersionType,
} from "../services/minecraftVersions";

type Filter = "all" | MinecraftVersionType;

interface MinecraftVersionPickerProps {
  selectedVersion?: string;
  installedVersions?: string[];
  onSelect: (version: MinecraftVersion) => void;
  onInstall?: (version: MinecraftVersion) => void;
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "release", label: "Релизы" },
  { id: "snapshot", label: "Снапшоты" },
  { id: "old_beta", label: "Beta" },
  { id: "old_alpha", label: "Alpha" },
];

const TYPE_LABEL: Record<MinecraftVersionType, string> = {
  release: "Релиз",
  snapshot: "Snapshot",
  old_beta: "Beta",
  old_alpha: "Alpha",
};

export default function MinecraftVersionPicker({
  selectedVersion,
  installedVersions = [],
  onSelect,
  onInstall,
}: MinecraftVersionPickerProps) {
  const [versions, setVersions] = useState<MinecraftVersion[]>([]);
  const [latest, setLatest] = useState<{ release: string; snapshot: string } | null>(null);
  const [filter, setFilter] = useState<Filter>("release");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadVersions(forceRefresh = false) {
    setLoading(true);
    setError("");
    try {
      const manifest = await getMinecraftVersionManifest(forceRefresh);
      const items = await getMinecraftVersions();
      setLatest(manifest.latest);
      setVersions(items);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось загрузить версии Minecraft.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVersions();
  }, []);

  const visibleVersions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return versions.filter((version) => {
      const matchesType = filter === "all" || version.type === filter;
      const matchesQuery = !normalized || version.id.toLowerCase().includes(normalized);
      return matchesType && matchesQuery;
    });
  }, [versions, filter, query]);

  const panel: CSSProperties = {
    background: "#100c1c",
    border: "1px solid #38265b",
    borderRadius: 14,
    color: "#f5f0ff",
    padding: 16,
    width: "100%",
    boxSizing: "border-box",
  };

  const button: React.CSSProperties = {
    background: "#211638",
    border: "1px solid #52377d",
    borderRadius: 9,
    color: "#eee5ff",
    cursor: "pointer",
    padding: "8px 12px",
  };

  return (
    <section style={panel} aria-label="Каталог версий Minecraft">
      <header style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20 }}>Версии Minecraft</h2>
          <p style={{ color: "#b8a9d4", margin: "5px 0 12px" }}>
            Официальный каталог Mojang · обновляется автоматически
          </p>
        </div>
        <button style={button} onClick={() => void loadVersions(true)} disabled={loading}>
          Обновить
        </button>
      </header>

      {latest && (
        <p style={{ color: "#cbb8f2", margin: "0 0 12px" }}>
          Последний релиз: <strong>{latest.release}</strong>
          {" · "}Последний Snapshot: <strong>{latest.snapshot}</strong>
        </p>
      )}

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Поиск версии, например 1.20.4 или 24w14a"
        aria-label="Поиск версии Minecraft"
        style={{
          width: "100%",
          boxSizing: "border-box",
          background: "#090711",
          border: "1px solid #493466",
          borderRadius: 9,
          color: "white",
          padding: 11,
          marginBottom: 10,
        }}
      />

      <nav style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 12 }}>
        {FILTERS.map((item) => (
          <button
            key={item.id}
            style={{
              ...button,
              background: filter === item.id ? "#7040b5" : button.background,
              borderColor: filter === item.id ? "#a879f0" : "#52377d",
            }}
            onClick={() => setFilter(item.id)}
            aria-pressed={filter === item.id}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {loading && <p role="status">Загружаем каталог Mojang…</p>}
      {error && (
        <div role="alert" style={{ color: "#ffb4c0" }}>
          <p>{error}</p>
          <button style={button} onClick={() => void loadVersions(true)}>Повторить</button>
        </div>
      )}

      {!loading && !error && (
        <>
          <p style={{ color: "#b8a9d4", fontSize: 13 }}>
            Найдено версий: {visibleVersions.length}
          </p>
          <div style={{ maxHeight: 360, overflowY: "auto", display: "grid", gap: 7 }}>
            {visibleVersions.map((version) => {
              const installed = installedVersions.includes(version.id);
              const selected = selectedVersion === version.id;
              return (
                <article
                  key={version.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                    padding: 10,
                    borderRadius: 9,
                    border: selected ? "1px solid #a879f0" : "1px solid #302344",
                    background: selected ? "#25183a" : "#171123",
                  }}
                >
                  <button
                    onClick={() => onSelect(version)}
                    style={{ ...button, border: 0, background: "transparent", textAlign: "left", flex: 1 }}
                  >
                    <strong>{version.id}</strong>
                    <span style={{ display: "block", color: "#b8a9d4", fontSize: 12 }}>
                      {TYPE_LABEL[version.type]} · {new Date(version.releaseTime).toLocaleDateString()}
                      {installed ? " · Установлена" : ""}
                    </span>
                  </button>
                  {onInstall && (
                    <button style={button} onClick={() => onInstall(version)} disabled={installed}>
                      {installed ? "Установлена" : "Установить"}
                    </button>
                  )}
                </article>
              );
            })}
            {visibleVersions.length === 0 && <p>Ничего не найдено.</p>}
          </div>
        </>
      )}
    </section>
  );
}
