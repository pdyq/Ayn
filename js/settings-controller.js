(function (global) {
  "use strict";

  const QUALITY_LABELS = Object.freeze({
    "144": "144p",
    "240": "240p",
    "360": "360p",
    audio: "Audio Only"
  });
  const SPEED_LABELS = Object.freeze({
    "0.5": "0.5x",
    "0.75": "0.75x",
    "1": "1x",
    "1.5": "1.5x",
    "2": "2x",
    "3": "3x"
  });
  const THEME_LABELS = Object.freeze({ light: "Light", dark: "Dark" });
  const MODE_LABELS = Object.freeze({ bridge: "Bridge", invidious: "Invidious" });
  const ENDPOINT_LABELS = Object.freeze({ default: "Default", custom: "Custom" });
  const START_LABELS = Object.freeze({
    subscriptions: "Follow",
    search: "Search",
    history: "History"
  });
  const ACCENT_LABELS = Object.freeze({
    red: "Red",
    orange: "Orange",
    yellow: "Yellow",
    green: "Green",
    aqua: "Aqua",
    blue: "Blue",
    purple: "Purple",
    pink: "Pink",
    monochrome: "Monochrome"
  });

  class AynSettingsController {
    constructor(app) {
      this.app = app;
      this.storage = global.AynStorage;
      this.instances = global.AynInstances;

      this.pages = {
        root: document.getElementById("settings-page-root"),
        start: document.getElementById("settings-page-start"),
        mode: document.getElementById("settings-page-mode"),
        endpoints: document.getElementById("settings-page-endpoints"),
        quality: document.getElementById("settings-page-quality"),
        speed: document.getElementById("settings-page-speed"),
        theme: document.getElementById("settings-page-theme"),
        accent: document.getElementById("settings-page-accent")
      };
      this.titles = {
        root: "Settings",
        start: "Default Page",
        mode: "Mode",
        endpoints: "Endpoints",
        quality: "Video Quality",
        speed: "Playback Speed",
        theme: "Theme",
        accent: "Accent Color"
      };

      this.elTitle = document.getElementById("settings-title");
      this.elInstanceInput = document.getElementById("instance-input");
      this.elBridgeInput = document.getElementById("bridge-input");

      this.valueEls = {
        start: document.getElementById("sval-start"),
        mode: document.getElementById("sval-mode"),
        endpoints: document.getElementById("sval-endpoints"),
        quality: document.getElementById("sval-quality"),
        speed: document.getElementById("sval-speed"),
        flip: document.getElementById("sval-flip"),
        theme: document.getElementById("sval-theme"),
        accent: document.getElementById("sval-accent"),
        accentSwatch: document.getElementById("sval-accent-swatch")
      };
      this.elRowEndpoints = document.getElementById("srow-endpoints");
      this.elRowInstance = document.getElementById("srow-instance");
      this.elRowCustomUrl = document.getElementById("srow-custom-url");

      this.currentPage = "root";
      this.stack = [];
      this.focusIndex = 0;
      this.navItems = [];

      this.bindEvents();
    }

    bindEvents() {
      [this.elInstanceInput, this.elBridgeInput].forEach((input) => {
        if (!input) return;
        input.addEventListener("focus", () => this.updateSoftkeys());
        input.addEventListener("blur", () => {
          if (input === this.elInstanceInput) this.persistInstance();
          else this.persistBridge();
          if (this.app.currentScreen === "settings" && !this.app.dialog.isOpen()) {
            this.updateSoftkeys();
          }
        });
      });
    }

    hydrate() {
      this.renderAll();
    }

    show() {
      this.stack = [];
      this.setPage("root");
    }

    setPage(name, push) {
      if (!this.pages[name]) return;
      if (push) this.stack.push(this.currentPage);
      this.currentPage = name;
      Object.keys(this.pages).forEach((pageName) => {
        const page = this.pages[pageName];
        if (page) page.hidden = pageName !== name;
      });
      if (this.elTitle) this.elTitle.textContent = this.titles[name] || "Settings";
      this.focusIndex = 0;
      this.setupNavigation();
      this.updateSoftkeys();
    }

    goBack() {
      if (this.stack.length > 0) {
        const previous = this.stack.pop();
        this.setPage(previous, false);
        return;
      }
      if (document.activeElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      }
      this.app.showScreen("main");
    }

    setupNavigation() {
      const page = this.pages[this.currentPage];
      this.navItems = page
        ? Array.from(page.querySelectorAll("[data-nav]")).filter(
            (el) => !el.hidden
          )
        : [];
      if (this.focusIndex >= this.navItems.length) {
        this.focusIndex = Math.max(0, this.navItems.length - 1);
      }
      this.updateHighlight();
    }

    updateHighlight() {
      Object.keys(this.pages).forEach((pageName) => {
        const page = this.pages[pageName];
        if (!page) return;
        page.querySelectorAll(".is-focused").forEach((el) => {
          el.classList.remove("is-focused");
        });
      });
      const active = this.navItems[this.focusIndex];
      if (active) {
        active.classList.add("is-focused");
        if (typeof active.scrollIntoView === "function") {
          active.scrollIntoView({ block: "nearest" });
        }
      }
    }

    updateSoftkeys() {
      const inputFocused =
        document.activeElement === this.elInstanceInput ||
        document.activeElement === this.elBridgeInput;
      this.app.softkeys.set("Back", inputFocused ? "DONE" : "SELECT", "");
    }

    markRadios(pageName, attr, value) {
      const page = this.pages[pageName];
      if (!page) return;
      page.querySelectorAll(`[data-${attr}]`).forEach((row) => {
        const button = row.querySelector(".kai-radio-btn");
        if (button) {
          button.classList.toggle("is-checked", row.dataset[attr] === value);
        }
      });
    }

    renderAll() {
      const settings = this.storage.getSettings();
      const theme = global.AynTheme
        ? global.AynTheme.getTheme()
        : "light";
      const accent = global.AynTheme
        ? global.AynTheme.getAccent()
        : "red";

      if (this.valueEls.mode) {
        this.valueEls.mode.textContent = MODE_LABELS[settings.mode] || "Bridge";
      }
      if (this.valueEls.start) {
        this.valueEls.start.textContent =
          START_LABELS[settings.startTab] || "Follow";
      }
      if (this.valueEls.endpoints) {
        this.valueEls.endpoints.textContent =
          ENDPOINT_LABELS[settings.bridgeEndpoint] || "Default";
      }
      if (this.valueEls.quality) {
        this.valueEls.quality.textContent =
          QUALITY_LABELS[settings.quality] || "360p";
      }
      if (this.valueEls.speed) {
        this.valueEls.speed.textContent = SPEED_LABELS[settings.speed] || "1x";
      }
      if (this.valueEls.flip) {
        this.valueEls.flip.textContent = settings.flipFullscreen ? "On" : "Off";
      }
      if (this.valueEls.theme) {
        this.valueEls.theme.textContent = THEME_LABELS[theme] || "Light";
      }
      if (this.valueEls.accent) {
        this.valueEls.accent.textContent = ACCENT_LABELS[accent] || "Red";
      }
      if (this.valueEls.accentSwatch) {
        this.valueEls.accentSwatch.setAttribute("data-swatch", accent);
      }

      if (this.elInstanceInput) {
        this.elInstanceInput.value = settings.instance;
      }
      if (this.elBridgeInput) {
        this.elBridgeInput.value =
          settings.bridgeEndpoint === "custom"
            ? settings.bridge
            : global.AynStorage.DEFAULT_BRIDGE_URL;
      }

      const bridgeMode = settings.mode === "bridge";
      if (this.elRowEndpoints) this.elRowEndpoints.hidden = !bridgeMode;
      if (this.elRowInstance) this.elRowInstance.hidden = bridgeMode;
      if (this.elRowCustomUrl) {
        this.elRowCustomUrl.hidden = !(
          bridgeMode && settings.bridgeEndpoint === "custom"
        );
      }

      this.markRadios("mode", "mode", settings.mode);
      this.markRadios("start", "starttab", settings.startTab);
      this.markRadios("endpoints", "endpoint", settings.bridgeEndpoint);
      this.markRadios("quality", "quality", settings.quality);
      this.markRadios("speed", "speed", settings.speed);
      this.markRadios("theme", "themeopt", theme);
      this.markRadios("accent", "accent", accent);

      this.setupNavigation();
    }

    selectStartTab(value) {
      this.storage.setStartTab(value);
      this.renderAll();
    }

    selectMode(value) {
      this.storage.setMode(value);
      this.instances.resetRotation();
      this.renderAll();
    }

    selectEndpoint(value) {
      this.storage.setBridgeEndpoint(value);
      this.renderAll();
      if (value === "custom" && this.elBridgeInput) {
        this.elBridgeInput.focus();
      }
    }

    selectQuality(value) {
      this.storage.setQuality(value);
      this.renderAll();
    }

    selectSpeed(value) {
      this.storage.setSpeed(value);
      this.renderAll();
    }

    toggleFlipFullscreen() {
      this.storage.setFlipFullscreen(!this.storage.getFlipFullscreen());
      this.renderAll();
    }

    selectTheme(value) {
      if (global.AynTheme) global.AynTheme.setTheme(value);
      this.renderAll();
    }

    selectAccent(value) {
      if (global.AynTheme) global.AynTheme.setAccent(value);
      this.renderAll();
    }

    persistInstance() {
      if (!this.elInstanceInput) return;
      const raw = this.elInstanceInput.value.trim();
      if (raw && !this.instances.normalizeBase(raw)) {
        this.app.dialog.openAlert(
          "Use a full https:// address for the instance.",
          "Invalid Instance"
        );
        this.elInstanceInput.value = this.storage.getInstance();
        return;
      }
      const previous = this.storage.getInstance();
      this.storage.setInstance(raw);
      if (previous !== this.storage.getInstance()) {
        this.instances.resetRotation();
      }
    }

    persistBridge() {
      if (!this.elBridgeInput) return;
      const raw = this.elBridgeInput.value.trim();
      if (!this.instances.normalizeBridgeBase(raw)) {
        this.app.dialog.openAlert(
          "Use a full https:// address for the custom bridge. Plain http is only allowed on your local network.",
          "Invalid Bridge"
        );
        this.elBridgeInput.value = this.storage.getBridge();
        return;
      }
      const previous = this.storage.getBridge();
      this.storage.setBridgeEndpoint("custom");
      this.storage.setBridge(raw);
      if (previous !== this.storage.getBridge()) {
        this.instances.resetRotation();
      }
    }

    testConnection() {
      const settings = this.storage.getSettings();
      let base = null;
      let target = "connection";
      if (settings.mode === "bridge") {
        base = this.instances.normalizeBridgeBase(settings.bridge);
        target = "bridge";
      } else {
        base = this.instances.normalizeBase(settings.instance);
        target = "instance";
      }
      if (!base) {
        this.app.dialog.openAlert(
          settings.mode === "bridge"
            ? "Choose a valid bridge endpoint first."
            : "Enter a valid Invidious instance first.",
          "Test Connection"
        );
        return;
      }
      this.app.dialog.openAlert(
        `Testing ${target}...`,
        "Test Connection"
      );
      this.instances
        .probe(base)
        .then((ok) => {
          if (this.app.dialog.isOpen()) this.app.dialog.close();
          this.app.dialog.openAlert(
            ok
              ? `The ${target} is reachable.`
              : `The ${target} did not respond.`,
            "Test Connection"
          );
        })
        .catch(() => {
          if (this.app.dialog.isOpen()) this.app.dialog.close();
          this.app.dialog.openAlert(
            `The ${target} did not respond.`,
            "Test Connection"
          );
        });
    }

    activate(row) {
      if (!row) return;
      const action = row.dataset.action;
      if (action === "start") return this.setPage("start", true);
      if (action === "mode") return this.setPage("mode", true);
      if (action === "endpoints") return this.setPage("endpoints", true);
      if (action === "quality") return this.setPage("quality", true);
      if (action === "speed") return this.setPage("speed", true);
      if (action === "flip") return this.toggleFlipFullscreen();
      if (action === "theme") return this.setPage("theme", true);
      if (action === "accent") return this.setPage("accent", true);
      if (action === "test") return this.testConnection();
      if (action === "input-instance") {
        if (this.elInstanceInput) this.elInstanceInput.focus();
        return;
      }
      if (action === "input-bridge") {
        if (this.elBridgeInput) this.elBridgeInput.focus();
        return;
      }
      if (row.dataset.starttab) return this.selectStartTab(row.dataset.starttab);
      if (row.dataset.mode) return this.selectMode(row.dataset.mode);
      if (row.dataset.endpoint) return this.selectEndpoint(row.dataset.endpoint);
      if (row.dataset.quality) return this.selectQuality(row.dataset.quality);
      if (row.dataset.speed) return this.selectSpeed(row.dataset.speed);
      if (row.dataset.themeopt) return this.selectTheme(row.dataset.themeopt);
      if (row.dataset.accent) return this.selectAccent(row.dataset.accent);
    }

    handleKeyDown(event) {
      const inputFocused =
        document.activeElement === this.elInstanceInput ||
        document.activeElement === this.elBridgeInput;

      if (inputFocused) {
        if (
          event.key === "Enter" ||
          event.key === "Backspace" ||
          event.key === "Escape" ||
          event.key === "SoftLeft"
        ) {
          event.preventDefault();
          document.activeElement.blur();
          return true;
        }
        return true;
      }

      if (this.navItems.length === 0) {
        if (
          event.key === "Backspace" ||
          event.key === "Escape" ||
          event.key === "SoftLeft"
        ) {
          event.preventDefault();
          this.goBack();
        }
        return true;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        this.focusIndex =
          (this.focusIndex - 1 + this.navItems.length) % this.navItems.length;
        this.updateHighlight();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        this.focusIndex = (this.focusIndex + 1) % this.navItems.length;
        this.updateHighlight();
      } else if (event.key === "Enter") {
        event.preventDefault();
        this.activate(this.navItems[this.focusIndex]);
      } else if (event.key === "SoftRight") {
        event.preventDefault();
      } else if (
        event.key === "SoftLeft" ||
        event.key === "Backspace" ||
        event.key === "Escape"
      ) {
        event.preventDefault();
        this.goBack();
      }

      return true;
    }
  }

  global.AynSettingsController = AynSettingsController;
})(window);
