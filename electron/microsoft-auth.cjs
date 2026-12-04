const fs = require("node:fs/promises");
const path = require("node:path");
const { safeStorage } = require("electron");

const DEVICE_CODE_URL = "https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode";
const TOKEN_URL = "https://login.microsoftonline.com/consumers/oauth2/v2.0/token";
const SESSION_FILE = "microsoft-session.bin";
const SCOPE = "XboxLive.signin offline_access";

async function readJson(response, label) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = (body.error ? body.error + ": " : "") + (body.error_description || body.Message || body.message || body.errorMessage || body.error || ("HTTP " + response.status));
    throw new Error(label + ": " + detail);
  }
  return body;
}

async function postForm(url, fields, label) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams(fields),
  });
  return readJson(response, label);
}

async function postJson(url, body, label) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "x-xbl-contract-version": "1" },
    body: JSON.stringify(body),
  });
  return readJson(response, label);
}

class MicrosoftAuth {
  constructor(userDataPath) {
    this.userDataPath = userDataPath;
    this.pending = null;
    this.session = null;
  }

  get sessionPath() {
    return path.join(this.userDataPath, SESSION_FILE);
  }

  async saveSecure(data) {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error("Системное защищённое хранилище недоступно. Вход отменён, токен не будет сохранён открытым текстом.");
    }
    if (process.platform === "linux" && safeStorage.getSelectedStorageBackend() === "basic_text") {
      throw new Error("В Linux не найден системный менеджер паролей (GNOME Keyring/KWallet). Настрой его, чтобы KAFEN мог безопасно сохранить сессию.");
    }
    await fs.mkdir(this.userDataPath, { recursive: true });
    const encrypted = safeStorage.encryptString(JSON.stringify(data));
    await fs.writeFile(this.sessionPath, encrypted, { mode: 0o600 });
  }

  async readSecure() {
    try {
      if (!safeStorage.isEncryptionAvailable()) return null;
      const encrypted = await fs.readFile(this.sessionPath);
      return JSON.parse(safeStorage.decryptString(encrypted));
    } catch {
      return null;
    }
  }

  async clearSecure() {
    await fs.rm(this.sessionPath, { force: true });
  }

  async start(clientId) {
    const id = String(clientId || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error("Укажи корректный Client ID публичного приложения Microsoft (GUID).");
    }
    const device = await postForm(DEVICE_CODE_URL, { client_id: id, scope: SCOPE }, "Microsoft Device Code");
    this.pending = {
      clientId: id,
      deviceCode: device.device_code,
      interval: Math.max(5, Number(device.interval || 5)),
      expiresAt: Date.now() + Number(device.expires_in || 900) * 1000,
    };
    return {
      userCode: device.user_code,
      verificationUri: device.verification_uri || "https://microsoft.com/devicelogin",
      message: device.message || "Открой страницу входа Microsoft и введи показанный код.",
      interval: this.pending.interval,
    };
  }

  async poll() {
    if (!this.pending) return { status: "none" };
    if (Date.now() >= this.pending.expiresAt) {
      this.pending = null;
      return { status: "expired", message: "Код входа истёк. Начни вход заново." };
    }
    const p = this.pending;
    let token;
    try {
      token = await postForm(TOKEN_URL, {
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        client_id: p.clientId,
        device_code: p.deviceCode,
      }, "Microsoft token");
    } catch (error) {
      const message = String(error.message || error);
      if (message.includes("authorization_pending")) return { status: "pending" };
      if (message.includes("slow_down")) {
        p.interval += 5;
        return { status: "pending", interval: p.interval };
      }
      if (message.includes("authorization_declined")) {
        this.pending = null;
        return { status: "declined", message: "Вход отменён в окне Microsoft." };
      }
      if (message.includes("expired_token")) {
        this.pending = null;
        return { status: "expired", message: "Код входа истёк. Начни вход заново." };
      }
      throw error;
    }
    this.pending = null;
    const authenticated = await this.exchangeForMinecraft(token.access_token);
    if (!token.refresh_token) throw new Error("Microsoft не выдал refresh token. Проверь разрешение offline_access в настройках приложения.");
    await this.saveSecure({ clientId: p.clientId, refreshToken: token.refresh_token });
    this.session = {
      ...authenticated,
      microsoftExpiresAt: Date.now() + Number(token.expires_in || 3600) * 1000,
      refreshToken: token.refresh_token,
      clientId: p.clientId,
    };
    return { status: "complete", account: this.publicAccount() };
  }

  async exchangeForMinecraft(microsoftAccessToken) {
    const xbl = await postJson("https://user.auth.xboxlive.com/user/authenticate", {
      Properties: { AuthMethod: "RPS", SiteName: "user.auth.xboxlive.com", RpsTicket: "d=" + microsoftAccessToken },
      RelyingParty: "http://auth.xboxlive.com",
      TokenType: "JWT",
    }, "Xbox Live");
    const xsts = await postJson("https://xsts.auth.xboxlive.com/xsts/authorize", {
      Properties: { SandboxId: "RETAIL", UserTokens: [xbl.Token] },
      RelyingParty: "rp://api.minecraftservices.com/",
      TokenType: "JWT",
    }, "Xbox XSTS");
    const xui = xsts.DisplayClaims && xsts.DisplayClaims.xui && xsts.DisplayClaims.xui[0];
    if (!xui || !xui.uhs || !xsts.Token) throw new Error("Xbox не вернул данные пользователя для Minecraft.");
    const mc = await postJson("https://api.minecraftservices.com/authentication/login_with_xbox", {
      identityToken: "XBL3.0 x=" + xui.uhs + ";" + xsts.Token,
    }, "Minecraft Services");
    const headers = { Authorization: "Bearer " + mc.access_token, Accept: "application/json" };
    const entResponse = await fetch("https://api.minecraftservices.com/entitlements/mcstore", { headers });
    const entitlements = await readJson(entResponse, "Проверка лицензии Minecraft");
    if (!Array.isArray(entitlements.items) || !entitlements.items.some((item) => item.name === "game_minecraft" || item.name === "product_minecraft")) {
      throw new Error("У этой Microsoft-учётной записи не найдена лицензия Minecraft Java Edition.");
    }
    const profileResponse = await fetch("https://api.minecraftservices.com/minecraft/profile", { headers });
    const profile = await readJson(profileResponse, "Профиль Minecraft");
    if (!profile.id || !profile.name) throw new Error("У аккаунта нет игрового профиля Minecraft Java Edition.");
    return {
      accessToken: mc.access_token,
      mcExpiresAt: Date.now() + Number(mc.expires_in || 86400) * 1000,
      profile: { id: profile.id, name: profile.name },
      xuid: xui.xid || "",
      userHash: xui.uhs,
    };
  }

  async restore() {
    if (this.session && this.session.mcExpiresAt > Date.now() + 60000) return this.publicAccount();
    const saved = await this.readSecure();
    if (!saved || !saved.refreshToken || !saved.clientId) return null;
    const refreshed = await postForm(TOKEN_URL, {
      client_id: saved.clientId,
      grant_type: "refresh_token",
      refresh_token: saved.refreshToken,
      scope: SCOPE,
    }, "Обновление Microsoft-сессии");
    const authenticated = await this.exchangeForMinecraft(refreshed.access_token);
    const refreshToken = refreshed.refresh_token || saved.refreshToken;
    await this.saveSecure({ clientId: saved.clientId, refreshToken });
    this.session = {
      ...authenticated,
      microsoftExpiresAt: Date.now() + Number(refreshed.expires_in || 3600) * 1000,
      refreshToken,
      clientId: saved.clientId,
    };
    return this.publicAccount();
  }

  publicAccount() {
    return this.session ? { name: this.session.profile.name, id: this.session.profile.id } : null;
  }

  async getLaunchSession() {
    if (!this.session || this.session.mcExpiresAt <= Date.now() + 60000) await this.restore();
    if (!this.session) return null;
    return {
      accessToken: this.session.accessToken,
      profile: this.session.profile,
      xuid: this.session.xuid,
      userHash: this.session.userHash,
    };
  }

  async logout() {
    this.pending = null;
    this.session = null;
    await this.clearSecure();
    return { ok: true };
  }
}

module.exports = MicrosoftAuth;
