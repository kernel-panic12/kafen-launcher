/**
 * KAFEN Launcher — Minecraft Java version catalogue.
 *
 * Reads Mojang's official version manifest at runtime, so new releases and
 * snapshots appear automatically without shipping a hard-coded version list.
 */

export type MinecraftVersionType = "release" | "snapshot" | "old_beta" | "old_alpha";

export interface MinecraftVersion {
  id: string;
  type: MinecraftVersionType;
  url: string;
  time: string;
  releaseTime: string;
  sha1: string;
  complianceLevel: number;
}

interface MojangManifest {
  latest: { release: string; snapshot: string };
  versions: MinecraftVersion[];
}

const MANIFEST_URL =
  "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";

let cachedManifest: MojangManifest | null = null;
let pendingRequest: Promise<MojangManifest> | null = null;

/** Fetch the complete official catalogue (release, snapshot, old beta and old alpha). */
export async function getMinecraftVersionManifest(
  forceRefresh = false,
): Promise<MojangManifest> {
  if (cachedManifest && !forceRefresh) return cachedManifest;
  if (pendingRequest && !forceRefresh) return pendingRequest;

  pendingRequest = (async () => {
    const response = await fetch(MANIFEST_URL, {
      headers: { Accept: "application/json" },
      cache: forceRefresh ? "no-cache" : "default",
    });

    if (!response.ok) {
      throw new Error(
        `Не удалось загрузить каталог Minecraft (HTTP ${response.status}). Проверь подключение к интернету.`,
      );
    }

    const manifest = (await response.json()) as MojangManifest;
    if (!Array.isArray(manifest.versions) || !manifest.latest) {
      throw new Error("Официальный манифест Minecraft имеет неизвестный формат.");
    }

    cachedManifest = manifest;
    return manifest;
  })();

  try {
    return await pendingRequest;
  } finally {
    pendingRequest = null;
  }
}

/** Return versions in the same order as Mojang publishes them (newest first). */
export async function getMinecraftVersions(
  types: MinecraftVersionType[] = ["release", "snapshot", "old_beta", "old_alpha"],
): Promise<MinecraftVersion[]> {
  const manifest = await getMinecraftVersionManifest();
  const allowed = new Set(types);
  return manifest.versions.filter((version) => allowed.has(version.type));
}

/** Search by version ID, e.g. "1.20.4", "24w14a" or "b1.7.3". */
export async function searchMinecraftVersions(
  query: string,
  types?: MinecraftVersionType[],
): Promise<MinecraftVersion[]> {
  const versions = await getMinecraftVersions(types);
  const normalized = query.trim().toLowerCase();
  if (!normalized) return versions;
  return versions.filter((version) => version.id.toLowerCase().includes(normalized));
}

/** Current stable and snapshot IDs supplied by Mojang. */
export async function getLatestMinecraftVersions(): Promise<{
  release: string;
  snapshot: string;
}> {
  const manifest = await getMinecraftVersionManifest();
  return manifest.latest;
}
