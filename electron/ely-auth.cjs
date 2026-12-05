const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { safeStorage } = require("electron");

const API = "https://authserver.ely.by";
const SESSION_FILE = "ely-session.bin";

async function request(endpoint, payload, label) {
  const response = await fetch(API + endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body.errorMessage || body.error || ("HTTP " + response.status);
    if (response.status === 401 && /two factor/i.test(String(message))) {
      throw new Error("ELY_TWO_FACTOR_REQUIRED");
    }
    throw new Error(label + ": " + message);
  }
  return body;
}

class ElyAuth {
  constructor(userDataPath) {
    this.userDataPath = userDataPath;
    this.session = null;
  }

  get sessionPath() {
    return path.join(this.userDataPath, SESSION_FILE);
  }

  async save(data) {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("Системное защищённое хранилище недоступно. Сессия Ely.by не будет сохранена открытым текстом.");
    }
    if (process.platform === "linux" && safeStorage.getSelectedStorageBackend() === "basic_text") {
      throw new Error("В Linux не найден системный менеджер паролей (GNOME Keyring/KWallet). Настрой его, чтобы безопасно сохранить сессию Ely.by.");
    }
    await fs.mkdir(this.userDataPath, { recursive: true });
    await fs.writeFile(this.sessionPath, safeStorage.encryptString(JSON.stringify(data)), { mode: 0o600 });
  }

  async read() {
    try {
      if (!safeStorage.isEncryptionAvailable()) return null;
      return JSON.parse(safeStorage.decryptString(await fs.readFile(this.sessionPath)));
    } catch {
      return null;
    }
  }

  async login(username, password, twoFactorCode = "") {
    const user = String(username || "").trim();
    const pass = String(password || "");
    if (!user || !pass) throw new Error("Укажи логин или E-mail и пароль Ely.by.");
    if (twoFactorCode && !/^\d{6}$/.test(String(twoFactorCode))) throw new Error("Код двухфакторной защиты должен содержать 6 цифр.");
    const clientToken = crypto.randomUUID();
    const result = await request("/auth/authenticate", {
      username: user,
      password: pass + (twoFactorCode ? ":" + twoFactorCode : ""),
      clientToken,
      requestUser: true,
    }, "Вход Ely.by");
    if (!result.accessToken || !result.selectedProfile?.id || !result.selectedProfile?.name) {
      throw new Error("Ely.by не вернул игровой профиль. Проверь аккаунт и попробуй снова.");
    }
    const saved = { accessToken: result.accessToken, clientToken, profile: result.selectedProfile };
    await this.save(saved);
    this.session = saved;
    return this.publicAccount();
  }

  async restore() {
    const saved = this.session || await this.read();
    if (!saved?.accessToken || !saved?.clientToken) return null;
    try {
      const refreshed = await request("/auth/refresh", {
        accessToken: saved.accessToken,
        clientToken: saved.clientToken,
        requestUser: true,
      }, "Обновление сессии Ely.by");
      const next = {
        accessToken: refreshed.accessToken || saved.accessToken,
        clientToken: saved.clientToken,
        profile: refreshed.selectedProfile || saved.profile,
      };
      if (!next.profile?.id || !next.profile?.name) throw new Error("Ely.by не вернул игровой профиль.");
      await this.save(next);
      this.session = next;
      return this.publicAccount();
    } catch (error) {
      if (/401|403|Forbidden|expired|Invalid/i.test(String(error.message || error))) {
        this.session = null;
        await fs.rm(this.sessionPath, { force: true }).catch(() => {});
        return null;
      }
      throw error;
    }
  }

  publicAccount() {
    return this.session?.profile
      ? { name: this.session.profile.name, id: this.session.profile.id }
      : null;
  }

  async getLaunchSession() {
    if (!this.session) await this.restore();
    if (!this.session) return null;
    return {
      accessToken: this.session.accessToken,
      profile: this.session.profile,
      userType: "legacy",
    };
  }

  async logout() {
    const saved = this.session || await this.read();
    if (saved?.accessToken && saved?.clientToken) {
      await request("/auth/invalidate", {
        accessToken: saved.accessToken,
        clientToken: saved.clientToken,
      }, "Выход Ely.by").catch(() => {});
    }
    this.session = null;
    await fs.rm(this.sessionPath, { force: true });
    return { ok: true };
  }
}

module.exports = ElyAuth;
