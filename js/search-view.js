(function (global) {
  "use strict";

  const TYPES = Object.freeze(["all", "video", "channel"]);
  const TYPE_LABELS = Object.freeze({
    all: "All",
    video: "Videos",
    channel: "Channels"
  });
  const TYPE_ACTIONS = Object.freeze({
    all: "Videos",
    video: "Channels",
    channel: "All"
  });
  const PLACEHOLDER = "Search YouTube";

  class AynSearchView {
    constructor(app) {
      this.app = app;
      this.storage = global.AynStorage;
      this.api = global.AynApi;
      this.ui = global.AynListUi;

      this.elTabField = document.getElementById("search-tab-field");
      this.elTabText = document.getElementById("search-tab-text");
      this.elTabType = document.getElementById("search-tab-type");
      this.elTabList = document.getElementById("search-tab-list");
      this.elField = document.getElementById("search-field");
      this.elInput = document.getElementById("search-input");
      this.elList = document.getElementById("search-page-list");
      this.elType = document.getElementById("search-type");

      this.query = "";
      this.items = [];
      this.recents = [];
      this.type = "all";
      this.page = 1;
      this.hasMore = false;
      this.loading = false;
      this.tabFocusIndex = 0;
      this.pageFocusIndex = -1;

      this.bindEvents();
    }

    bindEvents() {
      if (this.elInput) {
        this.elInput.addEventListener("blur", () => {
          if (this.app.currentScreen !== "search") return;
          this.applyPageFocus();
          this.updateSoftkeys();
        });
        this.elInput.addEventListener("focus", () => {
          if (this.app.currentScreen !== "search") return;
          this.pageFocusIndex = -1;
          this.applyPageFocus();
          this.updateSoftkeys();
        });
      }
    }

    isInputFocused() {
      return document.activeElement === this.elInput;
    }

    reset() {
      this.query = "";
      this.items = [];
      this.recents = [];
      this.type = "all";
      this.page = 1;
      this.hasMore = false;
      this.loading = false;
      this.tabFocusIndex = 0;
      this.pageFocusIndex = -1;
      if (this.elInput) this.elInput.value = "";
      this.renderTab();
      this.renderPage();
    }

    // The Search tab keeps the search bar and the results. The fullscreen page
    // is only for entering a query; it closes as soon as a search starts.
    showTab() {
      if (this.elTabField) this.elTabField.hidden = false;
      if (this.elTabList) this.elTabList.hidden = false;
      this.renderTab();
      this.app.softkeys.set("", "Open", "Settings");
    }

    hideTab() {
      if (this.elTabField) this.elTabField.hidden = true;
      if (this.elTabList) this.elTabList.hidden = true;
    }

    renderTab() {
      if (!this.elTabList) return;
      this.updateTypeBadge();

      if (this.elTabText) {
        this.elTabText.textContent = this.query || PLACEHOLDER;
        this.elTabText.classList.toggle("is-placeholder", !this.query);
      }

      this.ui.clearList(this.elTabList);

      if (this.loading) {
        this.elTabList.appendChild(this.ui.buildMessageRow("Searching..."));
      } else if (!this.query) {
        this.elTabList.appendChild(
          this.ui.buildMessageRow("Press OK to search YouTube.")
        );
      } else if (this.items.length === 0) {
        this.elTabList.appendChild(this.ui.buildMessageRow("No results found."));
      } else {
        this.items.forEach((item) => {
          if (item.type === "channel") {
            this.elTabList.appendChild(this.ui.buildChannelRow(item));
          } else {
            this.elTabList.appendChild(this.ui.buildVideoRow(item));
          }
        });
        if (this.hasMore) {
          this.elTabList.appendChild(this.ui.buildMoreRow("More results"));
        }
      }

      const total = 1 + this.ui.rowCount(this.elTabList);
      this.tabFocusIndex = Math.min(total - 1, Math.max(0, this.tabFocusIndex));
      this.applyTabFocus();
    }

    applyTabFocus() {
      if (this.elTabField) {
        this.elTabField.classList.toggle("is-focused", this.tabFocusIndex === 0);
      }
      this.ui.applyFocus(this.elTabList, this.tabFocusIndex - 1);
    }

    show() {
      if (this.elField) this.elField.hidden = false;
      if (this.elList) this.elList.hidden = false;
      if (this.elInput) this.elInput.value = this.query;
      this.pageFocusIndex = -1;
      this.renderPage();
      this.focusInput();
    }

    hide() {
      if (this.isInputFocused()) this.elInput.blur();
      if (this.elField) this.elField.hidden = true;
      if (this.elList) this.elList.hidden = true;
    }

    renderPage() {
      if (!this.elList) return;
      this.updateTypeBadge();
      this.ui.clearList(this.elList);
      this.recents = this.storage.getRecentSearches();

      if (this.recents.length > 0) {
        this.recents.forEach((recent) => {
          this.elList.appendChild(this.ui.buildTextRow(recent));
        });
      } else {
        this.elList.appendChild(
          this.ui.buildMessageRow("Type to search YouTube.")
        );
      }

      const total = this.ui.rowCount(this.elList);
      this.pageFocusIndex =
        total === 0
          ? -1
          : Math.min(total - 1, Math.max(-1, this.pageFocusIndex));
      this.applyPageFocus();
    }

    applyPageFocus() {
      if (this.elField) {
        this.elField.classList.toggle("is-active", this.pageFocusIndex === -1);
      }
      this.ui.applyFocus(this.elList, this.pageFocusIndex);
    }

    updateSoftkeys() {
      if (this.app.currentScreen !== "search") return;
      const typing = this.isInputFocused();
      let left = "";
      if (typing) {
        left = TYPE_ACTIONS[this.type] || "Videos";
      } else if (this.recents.length > 0) {
        left = "Clear";
      }
      this.app.softkeys.set(left, typing ? "Search" : "Open", "Settings");
    }

    updateTypeBadge() {
      const label = TYPE_LABELS[this.type] || "All";
      if (this.elType) {
        this.elType.textContent = label;
        this.elType.hidden = false;
      }
      if (this.elTabType) {
        this.elTabType.textContent = label;
        this.elTabType.hidden = false;
      }
    }

    runSearch(query) {
      const q = String(query || "").trim();
      if (!q) return;

      this.query = q;
      if (this.elInput) this.elInput.value = q;
      this.recents = this.storage.addRecentSearch(q);
      this.page = 1;
      this.items = [];
      this.hasMore = false;
      this.loading = true;
      this.tabFocusIndex = 0;
      this.pageFocusIndex = -1;

      // The fullscreen page is only for entering the query; the results show
      // in the Search tab under the bar that keeps the query visible.
      this.app.backToMain();

      const region = this.storage.getRegion();
      this.api
        .search(q, 1, region, this.type)
        .then((result) => {
          if (q !== this.query) return;
          this.loading = false;
          this.items = result.items;
          this.hasMore = Boolean(result.hasMore);
          this.renderTab();
        })
        .catch((err) => {
          if (q !== this.query) return;
          this.loading = false;
          this.renderTab();
          this.app.dialog.openAlert(
            this.api.friendlyMessage(err),
            "Search Failed"
          );
        });
    }

    runSearchFromInput() {
      const q = this.elInput ? this.elInput.value.trim() : "";
      if (q) this.runSearch(q);
    }

    clearSearch() {
      this.query = "";
      this.items = [];
      this.hasMore = false;
      this.page = 1;
      this.loading = false;
      this.tabFocusIndex = 0;
      if (this.elInput) this.elInput.value = "";
      this.renderTab();
      this.renderPage();
    }

    loadMore() {
      if (!this.query || this.loading || !this.hasMore) return;
      this.loading = true;
      this.renderTab();
      const page = this.page + 1;
      const region = this.storage.getRegion();
      const q = this.query;
      this.api
        .search(q, page, region, this.type)
        .then((result) => {
          if (q !== this.query) return;
          this.loading = false;
          this.page = page;
          this.items = this.items.concat(result.items);
          this.hasMore = Boolean(result.hasMore);
          this.renderTab();
        })
        .catch((err) => {
          if (q !== this.query) return;
          this.loading = false;
          this.renderTab();
          this.app.dialog.openAlert(
            this.api.friendlyMessage(err),
            "Search Failed"
          );
        });
    }

    focusInput() {
      this.pageFocusIndex = -1;
      this.applyPageFocus();
      if (this.elInput) this.elInput.focus();
      this.updateSoftkeys();
    }

    focusPageEdge(direction) {
      const total = this.ui.rowCount(this.elList);
      if (total === 0) {
        this.focusInput();
        return;
      }
      this.pageFocusIndex = direction > 0 ? 0 : total - 1;
      this.applyPageFocus();
      this.updateSoftkeys();
    }

    moveTabFocus(delta) {
      const total = 1 + this.ui.rowCount(this.elTabList);
      this.tabFocusIndex = (this.tabFocusIndex + delta + total) % total;
      this.applyTabFocus();
    }

    movePageFocus(delta) {
      const total = this.ui.rowCount(this.elList);
      const positions = total + 1;
      let position = this.pageFocusIndex + 1;
      position = (position + delta + positions) % positions;
      if (position === 0) {
        this.focusInput();
        return;
      }
      this.pageFocusIndex = position - 1;
      this.applyPageFocus();
      this.updateSoftkeys();
    }

    selectTab() {
      if (this.tabFocusIndex === 0) {
        this.app.openSearch();
        return;
      }
      if (this.loading) return;
      const index = this.tabFocusIndex - 1;
      if (this.hasMore && index === this.items.length) {
        this.loadMore();
        return;
      }
      const item = this.items[index];
      if (!item) return;
      if (item.type === "channel") {
        this.app.openChannelVideos({
          channelId: item.channelId,
          name: item.name,
          thumb: item.thumb
        });
      } else {
        this.app.openWatch(item);
      }
    }

    selectPage() {
      if (this.pageFocusIndex < 0) {
        this.focusInput();
        return;
      }
      const recent = this.recents[this.pageFocusIndex];
      if (recent) this.runSearch(recent);
    }

    clearRecents() {
      if (this.recents.length === 0) return;
      this.storage.clearRecentSearches();
      this.recents = [];
      this.pageFocusIndex = -1;
      this.renderPage();
      this.focusInput();
      this.app.showToast("Recent searches cleared.");
    }

    jumpToDigit(digit) {
      if (this.app.currentScreen === "main") {
        const total = 1 + this.ui.rowCount(this.elTabList);
        this.tabFocusIndex = this.ui.jumpIndexForDigit(digit, total);
        this.applyTabFocus();
        return;
      }
      if (this.app.currentScreen !== "search") return;
      const total = this.ui.rowCount(this.elList);
      if (total === 0) return;
      this.pageFocusIndex = this.ui.jumpIndexForDigit(digit, total);
      this.applyPageFocus();
      this.updateSoftkeys();
    }

    cycleType() {
      const index = TYPES.indexOf(this.type);
      this.type = TYPES[(index + 1) % TYPES.length];
      this.updateTypeBadge();
      this.updateSoftkeys();
    }

    handleKeyDown(event) {
      if (this.app.currentScreen === "main") {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          this.moveTabFocus(-1);
          return true;
        }
        if (event.key === "ArrowDown") {
          event.preventDefault();
          this.moveTabFocus(1);
          return true;
        }
        if (event.key === "Enter") {
          event.preventDefault();
          this.selectTab();
          return true;
        }
        if (event.key === "Backspace" || event.key === "Escape") {
          if (this.query || this.items.length > 0 || this.loading) {
            event.preventDefault();
            this.clearSearch();
            return true;
          }
          return false;
        }
        return false;
      }

      if (this.isInputFocused()) {
        if (event.key === "Enter") {
          event.preventDefault();
          this.runSearchFromInput();
        } else if (event.key === "SoftLeft") {
          event.preventDefault();
          this.cycleType();
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          this.elInput.blur();
          this.focusPageEdge(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          this.elInput.blur();
          this.focusPageEdge(-1);
        } else if (
          event.key === "Backspace" ||
          event.key === "Escape" ||
          event.key === "SoftRight"
        ) {
          event.preventDefault();
          this.elInput.blur();
        } else {
          return true;
        }
        return true;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        this.movePageFocus(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        this.movePageFocus(1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        this.selectPage();
      } else if (event.key === "SoftLeft") {
        event.preventDefault();
        this.clearRecents();
      } else if (event.key === "Backspace" || event.key === "Escape") {
        return false;
      } else if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        this.jumpToDigit(event.key);
      } else {
        return false;
      }
      return true;
    }
  }

  global.AynSearchView = AynSearchView;
})(window);
