const DEFAULT_COOLDOWN_MS = 60_000;

function parseKeys(envValue) {
  if (!envValue) return [];
  return envValue
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

export class GeminiKeyring {
  constructor({
    envVar = "GEMINI_API_KEYS",
    cooldownMs = DEFAULT_COOLDOWN_MS,
  } = {}) {
    this.envVar = envVar;
    this.cooldownMs = cooldownMs;
    this.keys = parseKeys(process.env[this.envVar]);
    this.pointer = 0;
    this.cooldowns = new Map();
  }

  refresh() {
    this.keys = parseKeys(process.env[this.envVar]);
    if (this.pointer >= this.keys.length) this.pointer = 0;
  }

  getKey() {
    if (!this.keys.length) {
      throw new Error(
        `No API keys found. Set ${this.envVar} to a comma-separated list.`
      );
    }

    const now = Date.now();
    const start = this.pointer;
    do {
      const key = this.keys[this.pointer];
      this.pointer = (this.pointer + 1) % this.keys.length;
      const until = this.cooldowns.get(key) || 0;
      if (until <= now) return key;
    } while (this.pointer !== start);

    const soonest = Math.min(...this.keys.map((k) => this.cooldowns.get(k) || 0));
    const waitMs = Math.max(0, soonest - now);
    throw new Error(`All keys are cooling down. Try again in ${waitMs}ms.`);
  }

  reportFailure(key, err) {
    if (!key) return;
    if (shouldCooldown(err)) {
      this.cooldowns.set(key, Date.now() + this.cooldownMs);
    }
  }
}

export function shouldCooldown(err) {
  if (!err) return false;
  const status = err.status || err.statusCode || err.code;
  if (status === 429 || status === 403) return true;
  const msg = String(err.message || err).toLowerCase();
  return msg.includes("quota") || msg.includes("rate") || msg.includes("exhaust");
}
