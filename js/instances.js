(function (global) {
  "use strict";

  // No Invidious instances are preset: the app's Invidious mode only uses an
  // instance the user explicitly configures. The bridge is the default path.
  const DEFAULTS = Object.freeze([]);

  const HEALTH_TIMEOUT_MS = 10000;
  const BRIDGE_COOLDOWN_MS = 60 * 1000;

  function normalizeBase(raw) {
    if (!raw || typeof raw !== "string") return null;
    let base = raw.trim();
    if (!base) return null;
    if (!/^https?:\/\//i.test(base)) {
      base = "https://" + base;
    }
    if (!/^https:\/\//i.test(base)) {
      return null;
    }
    base = base.replace(/\/+$/, "");
    if (base.length <= "https://".length) return null;
    return base;
  }

  // Bridges are personal services: plain http is allowed only for
  // localhost/private-network hosts so local testing works.
  function isPrivateHost(hostname) {
    const host = String(hostname || "").toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") return true;
    if (host.endsWith(".local") || host.endsWith(".lan") || host.endsWith(".internal")) {
      return true;
    }
    if (/^10\./.test(host) || /^192\.168\./.test(host)) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
    return false;
  }

  function normalizeBridgeBase(raw) {
    if (!raw || typeof raw !== "string") return null;
    let base = raw.trim();
    if (!base) return null;
    if (!/^https?:\/\//i.test(base)) {
      base = "https://" + base;
    }
    base = base.replace(/\/+$/, "");
    if (base.length <= "https://".length) return null;
    try {
      const url = new URL(base);
      if (url.protocol === "http:" && !isPrivateHost(url.hostname)) {
        return null;
      }
    } catch (_err) {
      return null;
    }
    return base;
  }

  class InstanceRotator {
    constructor(storage) {
      this.storage = storage;
      this.downSet = new Set();
      this.activeIndex = 0;
      this.bridgeDownUntil = 0;
    }

    getCustomBase() {
      const custom = this.storage.getInstance();
      return normalizeBase(custom);
    }

    getBridgeBase() {
      const bridge = this.storage.getBridge();
      return normalizeBridgeBase(bridge);
    }

    isBridgeMode() {
      return this.storage.getMode() === "bridge";
    }

    bridgeAvailable() {
      if (!this.isBridgeMode() || !this.getBridgeBase()) return false;
      return Date.now() >= this.bridgeDownUntil;
    }

    markBridgeDown() {
      this.bridgeDownUntil = Date.now() + BRIDGE_COOLDOWN_MS;
    }

    markBridgeUp() {
      this.bridgeDownUntil = 0;
    }

    getDefaults() {
      return DEFAULTS.slice();
    }

    getOrderedBases() {
      const bridge = this.getBridgeBase();
      const custom = this.getCustomBase();
      const defaults = this.getDefaults();

      let invidious = [];
      if (custom) invidious.push(custom);
      for (let i = 0; i < defaults.length; i++) {
        const base = defaults[(this.activeIndex + i) % defaults.length];
        if (base !== custom) invidious.push(base);
      }
      invidious = invidious.filter((base) => !this.downSet.has(base));

      if (invidious.length === 0) {
        this.downSet.clear();
        invidious = custom ? [custom] : defaults.slice();
      }

      if (bridge && this.isBridgeMode() && this.bridgeAvailable()) {
        return [bridge].concat(invidious);
      }
      return invidious;
    }

    markDown(base) {
      if (base) this.downSet.add(base);
    }

    markUp(base) {
      if (base) {
        this.downSet.delete(base);
        const defaults = this.getDefaults();
        const index = defaults.indexOf(base);
        if (index !== -1) {
          this.activeIndex = index;
        }
      }
    }

    resetRotation() {
      this.downSet.clear();
      this.activeIndex = 0;
      this.bridgeDownUntil = 0;
    }

    async healthCheck() {
      const bridge = this.isBridgeMode() ? this.getBridgeBase() : null;
      if (bridge) {
        try {
          const ok = await this.probe(bridge);
          if (ok) {
            this.markBridgeUp();
            return bridge;
          }
        } catch (_err) {
          // Fall through to the Invidious pool.
        }
        this.markBridgeDown();
      }

      const bases = this.getOrderedBases();
      for (let i = 0; i < bases.length; i++) {
        const base = bases[i];
        if (base === bridge) continue;
        try {
          const ok = await this.probe(base);
          if (ok) {
            this.markUp(base);
            return base;
          }
        } catch (_err) {
          // Continue with the next instance.
        }
        this.markDown(base);
      }
      return null;
    }

    async probe(base) {
      const controller = new AbortController();
      const timer = global.setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
      try {
        const response = await fetch(`${base}/api/v1/stats`, {
          signal: controller.signal,
          headers: { Accept: "application/json" }
        });
        if (response.ok) return true;
        // A reachable instance may disable /stats; any HTTP answer is a sign
        // of life, but only treat 2xx/4xx as reachable (5xx means unhealthy).
        return response.status < 500;
      } finally {
        global.clearTimeout(timer);
      }
    }
  }

  const KaiTubeInstances = new InstanceRotator(global.KaiTubeStorage);

  KaiTubeInstances.normalizeBase = normalizeBase;
  KaiTubeInstances.normalizeBridgeBase = normalizeBridgeBase;
  KaiTubeInstances.DEFAULTS = DEFAULTS;

  global.KaiTubeInstances = KaiTubeInstances;
})(window);
