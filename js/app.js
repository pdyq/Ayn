(function (global) {
  "use strict";

  const TABS = Object.freeze(["subscriptions", "search", "history"]);

  class AynApp {
    constructor() {
      this.currentScreen = "";
      this.currentTab = "subscriptions";

      this.storage = global.AynStorage;
      this.instances = global.AynInstances;

      this.screens = {
        main: document.getElementById("main-screen"),
        search: document.getElementById("search-screen"),
        watch: document.getElementById("watch-screen"),
        channel: document.getElementById("channel-screen"),
        player: document.getElementById("player-screen"),
        settings: document.getElementById("settings-screen")
      };

      this.els = {
        appRoot: document.querySelector(".kai-app"),
        headerTitle: document.getElementById("main-header-title"),
        tabBar: document.getElementById("main-tab-bar"),
        toast: document.getElementById("kai-toast")
      };

      this.softkeys = new global.AynSoftkeys();
      this.dialog = new global.AynDialogController(this);

      this.subscriptions = new global.AynSubscriptions(this);
      this.channelView = new global.AynChannelView(this);
      this.searchView = new global.AynSearchView(this);
      this.historyView = new global.AynHistoryView(this);
      this.watchView = new global.AynWatchView(this);
      this.commentsView = new global.AynCommentsView(this);
      this.player = new global.AynPlayer(this);
      this.settings = new global.AynSettingsController(this);

      this.toastTimer = null;
      this.healthChecked = false;
      this.channelReturn = "main";
    }

    init() {
      this.settings.hydrate();
      document.addEventListener("keydown", (event) => this.handleKeyDown(event));
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && this.currentScreen === "main") {
          if (this.currentTab === "history") {
            this.historyView.refresh();
          }
        }
      });

      this.showScreen("main");
      this.switchTab(this.storage.getStartTab());
      this.runBootHealthCheck();
    }

    runBootHealthCheck() {
      if (this.healthChecked) return;
      this.healthChecked = true;
      // Invidious mode with no configured instance has nothing to probe; the
      // Settings screen is the guidance, so don't nag on every launch.
      if (this.storage.getMode() === "invidious" && !this.instances.getCustomBase()) {
        return;
      }
      this.instances
        .healthCheck()
        .then((base) => {
          if (!base) {
            this.dialog.openAlert(
              this.storage.getMode() === "bridge"
                ? "The bridge is not responding right now. Check your connection, or switch Mode in Settings."
                : "No Invidious instance reachable. Check your instance in Settings.",
              "Servers Unavailable"
            );
          }
        })
        .catch(() => {
          this.dialog.openAlert(
            "Could not check the video servers. Check your connection.",
            "Servers Unavailable"
          );
        });
    }

    showScreen(screenName) {
      // Leaving the player must halt playback: hidden media elements keep
      // playing (and keep the audio channel) otherwise.
      if (this.currentScreen === "player" && screenName !== "player") {
        this.player.stop();
      }
      this.currentScreen = screenName;
      Object.keys(this.screens).forEach((name) => {
        const el = this.screens[name];
        if (el) el.style.display = name === screenName ? "flex" : "none";
      });

      if (document.activeElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      }

      if (screenName === "main") {
        this.updateMainChrome();
      } else if (screenName === "search") {
        this.searchView.show();
      } else if (screenName === "watch") {
        this.watchView.show();
      } else if (screenName === "channel") {
        this.channelView.show();
      } else if (screenName === "player") {
        this.player.show();
      } else if (screenName === "settings") {
        this.settings.show();
      }
    }

    getTabView() {
      if (this.currentTab === "search") return this.searchView;
      if (this.currentTab === "history") return this.historyView;
      return this.subscriptions;
    }

    switchTab(target) {
      if (typeof target === "number") {
        const index =
          (TABS.indexOf(this.currentTab) + target + TABS.length) % TABS.length;
        this.currentTab = TABS[index];
      } else if (TABS.includes(target)) {
        this.currentTab = target;
      }
      this.updateMainChrome();
    }

    updateMainChrome() {
      const tabEls = this.els.tabBar
        ? this.els.tabBar.querySelectorAll(".kai-tab")
        : [];
      tabEls.forEach((tab) => {
        tab.classList.toggle("is-active", tab.dataset.tab === this.currentTab);
      });

      let title = "Ayn";
      if (this.currentTab === "subscriptions") {
        title = "Follow";
      } else if (this.currentTab === "search") {
        title = "Search";
      } else if (this.currentTab === "history") {
        title = "History";
      }
      if (this.els.headerTitle) this.els.headerTitle.textContent = title;

      this.subscriptions.hide();
      this.searchView.hideTab();
      this.historyView.hide();

      if (this.currentTab === "subscriptions") {
        this.subscriptions.show();
      } else if (this.currentTab === "search") {
        this.searchView.showTab();
      } else if (this.currentTab === "history") {
        this.historyView.show();
      }
    }

    openWatch(item) {
      this.showScreen("watch");
      this.watchView.open(item.videoId, item, {});
    }

    openWatchFromHistory(entry) {
      this.showScreen("watch");
      this.watchView.open(
        entry.videoId,
        { title: entry.title, thumb: entry.thumb, author: entry.author },
        { resumeSec: entry.positionSec || 0 }
      );
    }

    playVideo(details, opts) {
      this.showScreen("player");
      this.player.load(details, opts || {});
    }

    openChannelVideos(channel, returnScreen) {
      this.channelReturn = returnScreen === "watch" ? "watch" : "main";
      this.showScreen("channel");
      this.channelView.open(channel);
    }

    closeChannel() {
      const target = this.channelReturn || "main";
      this.channelReturn = "main";
      this.showScreen(target);
      if (target === "watch") this.watchView.focusTarget(1);
    }

    openSearch() {
      this.showScreen("search");
    }

    openSettings() {
      this.showScreen("settings");
    }

    backToMain() {
      this.showScreen("main");
    }

    showToast(text) {
      const toast = this.els.toast;
      if (!toast) return;
      toast.textContent = text;
      toast.hidden = false;
      toast.classList.add("is-visible");
      if (this.toastTimer !== null) {
        global.clearTimeout(this.toastTimer);
      }
      this.toastTimer = global.setTimeout(() => {
        toast.classList.remove("is-visible");
        toast.hidden = true;
        this.toastTimer = null;
      }, 2500);
    }

    handleKeyDown(event) {
      // Desktop testing fallback: KaiOS softkeys don't exist on desktop
      // keyboards, and these keys never fire on the device itself.
      if (event.key === "F1" || event.key === "PageUp") {
        event.preventDefault();
        this.routeKeyEvent({ key: "SoftLeft", preventDefault() {} });
        return;
      }
      if (event.key === "F2" || event.key === "PageDown") {
        event.preventDefault();
        this.routeKeyEvent({ key: "SoftRight", preventDefault() {} });
        return;
      }

      this.routeKeyEvent(event);
    }

    routeKeyEvent(event) {
      if (this.dialog.isOpen()) {
        this.dialog.handleKeyDown(event);
        return;
      }

      if (this.currentScreen === "main") {
        this.handleMainKeyDown(event);
      } else if (this.currentScreen === "search") {
        if (!this.searchView.handleKeyDown(event)) {
          if (event.key === "Backspace" || event.key === "Escape") {
            event.preventDefault();
            this.backToMain();
          } else if (event.key === "SoftRight") {
            event.preventDefault();
            this.openSettings();
          }
        }
      } else if (this.currentScreen === "watch") {
        this.watchView.handleKeyDown(event);
      } else if (this.currentScreen === "channel") {
        if (!this.channelView.handleKeyDown(event) && event.key === "SoftRight") {
          event.preventDefault();
          this.openSettings();
        }
      } else if (this.currentScreen === "player") {
        this.player.handleKeyDown(event);
      } else if (this.currentScreen === "settings") {
        this.settings.handleKeyDown(event);
      }
    }

    handleMainKeyDown(event) {
      const tabView = this.getTabView();
      if (tabView.handleKeyDown(event)) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        this.switchTab(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        this.switchTab(1);
      } else if (event.key === "SoftLeft") {
        event.preventDefault();
        if (typeof tabView.handleSoftLeft === "function") {
          tabView.handleSoftLeft();
        }
      } else if (event.key === "SoftRight") {
        event.preventDefault();
        if (
          typeof tabView.handleSoftRight === "function" &&
          tabView.handleSoftRight()
        ) {
          return;
        }
        this.openSettings();
      } else if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        tabView.jumpToDigit(event.key);
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    try {
      const app = new AynApp();
      global.aynApp = app;
      app.init();
    } catch (err) {
      console.error("[Ayn] Launch failed:", err);
    }
  });

  global.AynApp = AynApp;
})(window);
