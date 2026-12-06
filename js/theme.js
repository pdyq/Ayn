(function (global) {
  "use strict";

  const THEME_KEY = "theme";
  const ACCENT_KEY = "accent";
  const THEMES = Object.freeze(["light", "dark"]);
  const ACCENTS = Object.freeze([
    "red",
    "orange",
    "yellow",
    "green",
    "aqua",
    "blue",
    "purple",
    "pink",
    "monochrome"
  ]);

  function readAllowed(key, allowed, fallback) {
    try {
      const value = global.localStorage.getItem(key);
      return allowed.includes(value) ? value : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      global.localStorage.setItem(key, value);
    } catch (_err) {
      // Ignore storage quota errors on restricted devices.
    }
  }

  function apply(theme, accent) {
    if (document.documentElement) {
      document.documentElement.setAttribute("data-theme", theme);
      document.documentElement.setAttribute("data-accent", accent);
    }
    if (document.body) {
      document.body.setAttribute("data-theme", theme);
      document.body.setAttribute("data-accent", accent);
    }
  }

  const KaiTubeTheme = {
    THEMES,
    ACCENTS,

    getTheme() {
      return readAllowed(THEME_KEY, THEMES, "light");
    },

    getAccent() {
      return readAllowed(ACCENT_KEY, ACCENTS, "red");
    },

    preview(theme, accent) {
      apply(
        THEMES.includes(theme) ? theme : "light",
        ACCENTS.includes(accent) ? accent : "red"
      );
    },

    setTheme(value) {
      const theme = THEMES.includes(value) ? value : "light";
      write(THEME_KEY, theme);
      apply(theme, this.getAccent());
      return theme;
    },

    setAccent(value) {
      const accent = ACCENTS.includes(value) ? value : "red";
      write(ACCENT_KEY, accent);
      apply(this.getTheme(), accent);
      return accent;
    },

    apply,

    loadAndApply() {
      const theme = this.getTheme();
      const accent = this.getAccent();
      apply(theme, accent);
      return { theme, accent };
    }
  };

  global.KaiTubeTheme = KaiTubeTheme;
  KaiTubeTheme.loadAndApply();

  if (!document.body) {
    document.addEventListener("DOMContentLoaded", () => KaiTubeTheme.loadAndApply());
  }
})(window);
