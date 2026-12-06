(function (global) {
  "use strict";

  const SETTINGS_KEY = "ayn.settings.v1";
  const SUBS_KEY = "ayn.subs.v1";
  const FEED_CACHE_KEY = "ayn.feedcache.v1";
  const HISTORY_KEY = "ayn.history.v1";
  const HISTORY_LIMIT = 50;
  const SEARCHES_KEY = "ayn.searches.v1";
  const SEARCHES_LIMIT = 10;

  const DEFAULT_BRIDGE_URL = "https://ayn-bridge.pdyq.fyi";
  const MODES = Object.freeze(["bridge", "invidious"]);
  const BRIDGE_ENDPOINTS = Object.freeze(["default", "custom"]);
  const START_TABS = Object.freeze(["subscriptions", "search", "history"]);

  const DEFAULT_SETTINGS = Object.freeze({
    mode: "bridge",
    bridgeEndpoint: "default",
    instance: "",
    bridge: DEFAULT_BRIDGE_URL,
    quality: "360",
    speed: "1",
    flipFullscreen: true,
    startTab: "subscriptions",
    region: "US"
  });

  const QUALITIES = Object.freeze(["144", "240", "360", "audio"]);
  const SPEEDS = Object.freeze(["0.5", "0.75", "1", "1.5", "2", "3"]);

  function normalizeSpeed(value) {
    const raw = String(value || "").trim();
    return SPEEDS.includes(raw) ? raw : "1";
  }

  function normalizeQuality(value) {
    if (value === "auto") return "360";
    if (value === "180") return "240";
    return QUALITIES.includes(value) ? value : "360";
  }

  function readJson(key, fallback) {
    try {
      if (!global.localStorage) return fallback;
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_err) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      if (!global.localStorage) return;
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (_err) {
      // Ignore storage quota errors on restricted devices.
    }
  }

  function normalizeSettings(raw) {
    const settings = raw && typeof raw === "object" ? raw : {};
    const bridge =
      typeof settings.bridge === "string" && settings.bridge.trim()
        ? settings.bridge.trim()
        : DEFAULT_BRIDGE_URL;
    let bridgeEndpoint = BRIDGE_ENDPOINTS.includes(settings.bridgeEndpoint)
      ? settings.bridgeEndpoint
      : bridge !== DEFAULT_BRIDGE_URL
        ? "custom"
        : "default";
    if (bridgeEndpoint === "default") {
      // The default endpoint is a fixed public deployment.
      return {
        mode: MODES.includes(settings.mode) ? settings.mode : "bridge",
        bridgeEndpoint,
        instance: typeof settings.instance === "string" ? settings.instance : "",
        bridge: DEFAULT_BRIDGE_URL,
        quality: normalizeQuality(settings.quality),
        speed: normalizeSpeed(settings.speed),
        flipFullscreen: settings.flipFullscreen !== false,
        startTab: START_TABS.includes(settings.startTab)
          ? settings.startTab
          : "subscriptions",
        region:
          typeof settings.region === "string" && settings.region.trim()
            ? settings.region.trim().slice(0, 16)
            : "US"
      };
    }
    return {
      mode: MODES.includes(settings.mode) ? settings.mode : "bridge",
      bridgeEndpoint,
      instance: typeof settings.instance === "string" ? settings.instance : "",
      bridge,
      quality: normalizeQuality(settings.quality),
      speed: normalizeSpeed(settings.speed),
      flipFullscreen: settings.flipFullscreen !== false,
      startTab: START_TABS.includes(settings.startTab)
        ? settings.startTab
        : "subscriptions",
      region:
        typeof settings.region === "string" && settings.region.trim()
          ? settings.region.trim().slice(0, 16)
          : "US"
    };
  }

  function normalizeSub(raw) {
    if (!raw || typeof raw !== "object") return null;
    const ucid = String(raw.ucid || "").trim();
    const author = String(raw.author || "").trim();
    if (!ucid || !author) return null;
    return {
      ucid,
      author,
      avatarUrl: String(raw.avatarUrl || "")
    };
  }

  function normalizeHistoryEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const videoId = String(raw.videoId || "").trim();
    if (!videoId) return null;
    return {
      videoId,
      title: String(raw.title || ""),
      author: String(raw.author || ""),
      thumb: String(raw.thumb || ""),
      positionSec: Math.max(0, Number(raw.positionSec) || 0),
      durationSec: Math.max(0, Number(raw.durationSec) || 0),
      ts: Number(raw.ts) || Date.now()
    };
  }

  const AynStorage = {
    QUALITIES,
    SPEEDS,
    MODES,
    BRIDGE_ENDPOINTS,
    START_TABS,
    DEFAULT_BRIDGE_URL,

    getSettings() {
      return normalizeSettings(readJson(SETTINGS_KEY, DEFAULT_SETTINGS));
    },

    saveSettings(settings) {
      writeJson(SETTINGS_KEY, normalizeSettings(settings));
    },

    getMode() {
      return this.getSettings().mode;
    },

    setMode(value) {
      const settings = this.getSettings();
      settings.mode = MODES.includes(value) ? value : "bridge";
      this.saveSettings(settings);
    },

    getBridgeEndpoint() {
      return this.getSettings().bridgeEndpoint;
    },

    setBridgeEndpoint(value) {
      const settings = this.getSettings();
      settings.bridgeEndpoint = BRIDGE_ENDPOINTS.includes(value) ? value : "default";
      if (settings.bridgeEndpoint === "default") {
        settings.bridge = DEFAULT_BRIDGE_URL;
      }
      this.saveSettings(settings);
    },

    getInstance() {
      return this.getSettings().instance;
    },

    setInstance(value) {
      const settings = this.getSettings();
      settings.instance = String(value || "").trim();
      this.saveSettings(settings);
    },

    getBridge() {
      return this.getSettings().bridge;
    },

    setBridge(value) {
      const settings = this.getSettings();
      settings.bridge = String(value || "").trim() || DEFAULT_BRIDGE_URL;
      this.saveSettings(settings);
    },

    getQuality() {
      return this.getSettings().quality;
    },

    setQuality(value) {
      const settings = this.getSettings();
      settings.quality = normalizeQuality(value);
      this.saveSettings(settings);
    },

    getSpeed() {
      return this.getSettings().speed;
    },

    setSpeed(value) {
      const settings = this.getSettings();
      settings.speed = normalizeSpeed(value);
      this.saveSettings(settings);
    },

    getFlipFullscreen() {
      return this.getSettings().flipFullscreen !== false;
    },

    setFlipFullscreen(value) {
      const settings = this.getSettings();
      settings.flipFullscreen = Boolean(value);
      this.saveSettings(settings);
    },

    getStartTab() {
      return this.getSettings().startTab;
    },

    setStartTab(value) {
      const settings = this.getSettings();
      settings.startTab = START_TABS.includes(value)
        ? value
        : "subscriptions";
      this.saveSettings(settings);
    },

    getRegion() {
      return this.getSettings().region;
    },

    setRegion(value) {
      const settings = this.getSettings();
      settings.region = String(value || "").trim().slice(0, 16) || "US";
      this.saveSettings(settings);
    },

    getSubs() {
      const raw = readJson(SUBS_KEY, []);
      if (!Array.isArray(raw)) return [];
      return raw.map(normalizeSub).filter(Boolean);
    },

    setSubs(subs) {
      const clean = Array.isArray(subs)
        ? subs.map(normalizeSub).filter(Boolean)
        : [];
      writeJson(SUBS_KEY, clean);
      return clean;
    },

    isSubscribed(ucid) {
      return this.getSubs().some((sub) => sub.ucid === ucid);
    },

    addSub(sub) {
      const normalized = normalizeSub(sub);
      if (!normalized) return this.getSubs();
      const subs = this.getSubs().filter((item) => item.ucid !== normalized.ucid);
      subs.unshift(normalized);
      return this.setSubs(subs);
    },

    removeSub(ucid) {
      return this.setSubs(this.getSubs().filter((sub) => sub.ucid !== ucid));
    },

    setSubAvatar(ucid, avatarUrl) {
      const url = String(avatarUrl || "").trim();
      if (!ucid || !url) return this.getSubs();
      let changed = false;
      const next = this.getSubs().map((sub) => {
        if (sub.ucid === ucid && sub.avatarUrl !== url) {
          changed = true;
          return { ...sub, avatarUrl: url };
        }
        return sub;
      });
      return changed ? this.setSubs(next) : next;
    },

    // Reorder the follow list (edit mode). Returns the resulting list.
    moveSub(index, delta) {
      const subs = this.getSubs();
      const target = index + delta;
      if (
        index < 0 ||
        index >= subs.length ||
        target < 0 ||
        target >= subs.length
      ) {
        return subs;
      }
      const [item] = subs.splice(index, 1);
      subs.splice(target, 0, item);
      return this.setSubs(subs);
    },

    getFeedCache() {
      const raw = readJson(FEED_CACHE_KEY, {});
      return raw && typeof raw === "object" ? raw : {};
    },

    getFeedCacheEntry(ucid) {
      const entry = this.getFeedCache()[ucid];
      if (!entry || typeof entry !== "object" || !Array.isArray(entry.items)) {
        return null;
      }
      return {
        ts: Number(entry.ts) || 0,
        items: entry.items
      };
    },

    setFeedCacheEntry(ucid, items) {
      const cache = this.getFeedCache();
      cache[ucid] = {
        ts: Date.now(),
        items: Array.isArray(items) ? items : []
      };
      writeJson(FEED_CACHE_KEY, cache);
    },

    clearFeedCache() {
      writeJson(FEED_CACHE_KEY, {});
    },

    getHistory() {
      const raw = readJson(HISTORY_KEY, []);
      if (!Array.isArray(raw)) return [];
      return raw.map(normalizeHistoryEntry).filter(Boolean);
    },

    getHistoryEntry(videoId) {
      return this.getHistory().find((entry) => entry.videoId === videoId) || null;
    },

    updateHistory(entry) {
      const normalized = normalizeHistoryEntry(entry);
      if (!normalized) return this.getHistory();

      normalized.ts = Date.now();
      const history = this.getHistory().filter(
        (item) => item.videoId !== normalized.videoId
      );
      history.unshift(normalized);
      const capped = history.slice(0, HISTORY_LIMIT);
      writeJson(HISTORY_KEY, capped);
      return capped;
    },

    clearHistory() {
      writeJson(HISTORY_KEY, []);
    },

    removeHistoryEntry(videoId) {
      const id = String(videoId || "").trim();
      if (!id) return this.getHistory();
      const history = this.getHistory().filter((entry) => entry.videoId !== id);
      writeJson(HISTORY_KEY, history);
      return history;
    },

    getRecentSearches() {
      const raw = readJson(SEARCHES_KEY, []);
      if (!Array.isArray(raw)) return [];
      const seen = new Set();
      const searches = [];
      raw.forEach((value) => {
        const query = String(value || "").trim();
        const key = query.toLowerCase();
        if (!query || seen.has(key)) return;
        seen.add(key);
        searches.push(query);
      });
      return searches.slice(0, SEARCHES_LIMIT);
    },

    addRecentSearch(query) {
      const value = String(query || "").trim();
      if (!value) return this.getRecentSearches();
      const key = value.toLowerCase();
      const searches = this.getRecentSearches().filter(
        (entry) => entry.toLowerCase() !== key
      );
      searches.unshift(value);
      const capped = searches.slice(0, SEARCHES_LIMIT);
      writeJson(SEARCHES_KEY, capped);
      return capped;
    },

    clearRecentSearches() {
      writeJson(SEARCHES_KEY, []);
    }
  };

  global.AynStorage = AynStorage;
})(window);
