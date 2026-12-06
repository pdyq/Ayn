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

  class KaiTubeSearchView {
    constructor(app) {
      this.app = app;
      this.storage = global.KaiTubeStorage;
      this.api = global.KaiTubeApi;
      this.ui = global.KaiTubeListUi;

      this.elField = document.getElementById("search-field");
      this.elInput = document.getElementById("search-input");
      this.elList = document.getElementById("search-list");
      this.elType = document.getElementById("search-type");

      this.query = "";
      this.items = [];
      this.recents = [];
      this.type = "all";
      this.page = 1;
      this.hasMore = false;
      this.loading = false;
      this.focusIndex = -1;

      this.bindEvents();
    }

    bindEvents() {
      if (this.elInput) {
        this.elInput.addEventListener("blur", () => this.updateSoftkeys());
        this.elInput.addEventListener("focus", () => this.updateSoftkeys());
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
      this.focusIndex = -1;
      if (this.elInput) this.elInput.value = "";
      this.render();
    }

    show() {
      if (this.elField) this.elField.hidden = false;
      if (this.elList) this.elList.hidden = false;
      this.render();
      this.updateSoftkeys();
    }

    hide() {
      if (this.elField) this.elField.hidden = true;
      if (this.elList) this.elList.hidden = true;
      if (this.isInputFocused()) this.elInput.blur();
    }

    updateSoftkeys() {
      const center = this.isInputFocused() ? "Search" : "SELECT";
      const left = this.showingRecents()
        ? "Clear"
        : TYPE_ACTIONS[this.type] || "Videos";
      this.app.softkeys.set(left, center, "Settings");
    }

    showingRecents() {
      return (
        !this.query &&
        !this.loading &&
        this.items.length === 0 &&
        this.recents.length > 0
      );
    }

    updateTypeBadge() {
      if (!this.elType) return;
      this.elType.textContent = TYPE_LABELS[this.type] || "All";
      this.elType.hidden = false;
    }

    render() {
      if (!this.elList) return;
      this.ui.clearList(this.elList);
      this.updateTypeBadge();

      if (this.loading) {
        this.elList.appendChild(this.ui.buildMessageRow("Searching..."));
        return;
      }

      if (!this.query) {
        this.recents = this.storage.getRecentSearches();
        if (this.recents.length > 0) {
          this.elList.appendChild(
            this.ui.buildMessageRow("Recent searches")
          );
          this.recents.forEach((query) => {
            this.elList.appendChild(this.ui.buildTextRow(query));
          });
          this.ui.applyFocus(this.elList, this.focusIndex);
          return;
        }
        this.elList.appendChild(this.ui.buildMessageRow("Press OK to search."));
        return;
      }

      if (this.items.length === 0) {
        this.elList.appendChild(this.ui.buildMessageRow("No results found."));
        return;
      }

      this.items.forEach((item) => {
        if (item.type === "channel") {
          this.elList.appendChild(this.ui.buildChannelRow(item));
        } else {
          this.elList.appendChild(this.ui.buildVideoRow(item));
        }
      });

      if (this.hasMore) {
        this.elList.appendChild(this.ui.buildMoreRow("More results"));
      }

      this.ui.applyFocus(this.elList, this.focusIndex);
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
      this.focusIndex = -1;
      this.render();
      this.updateSoftkeys();

      const region = this.storage.getRegion();
      this.api
        .search(q, 1, region, this.type)
        .then((result) => {
          if (q !== this.query) return;
          this.loading = false;
          this.items = result.items;
          this.hasMore = Boolean(result.hasMore);
          this.render();
        })
        .catch((err) => {
          if (q !== this.query) return;
          this.loading = false;
          this.render();
          this.app.dialog.openAlert(
            this.api.friendlyMessage(err),
            "Search Failed"
          );
        });
    }

    runSearchFromInput() {
      const q = this.elInput ? this.elInput.value.trim() : "";
      if (this.elInput) this.elInput.blur();
      if (q) this.runSearch(q);
      this.updateSoftkeys();
    }

    clearResults() {
      this.items = [];
      this.hasMore = false;
      this.page = 1;
      this.loading = false;
      this.query = "";
      this.focusIndex = -1;
      this.render();
      this.updateSoftkeys();
    }

    loadMore() {
      if (!this.query || this.loading || !this.hasMore) return;
      this.loading = true;
      this.render();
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
          this.render();
        })
        .catch((err) => {
          if (q !== this.query) return;
          this.loading = false;
          this.render();
          this.app.dialog.openAlert(
            this.api.friendlyMessage(err),
            "Search Failed"
          );
        });
    }

    focusInput() {
      if (!this.elInput) return;
      this.focusIndex = -1;
      this.ui.applyFocus(this.elList, -1);
      this.elInput.focus();
      this.updateSoftkeys();
    }

    rowCount() {
      return this.ui.rowCount(this.elList);
    }

    moveFocus(delta) {
      const total = this.rowCount();
      if (total === 0) {
        this.focusIndex = -1;
        return;
      }
      if (this.focusIndex === -1) {
        this.focusIndex = delta > 0 ? 0 : total - 1;
      } else {
        this.focusIndex = (this.focusIndex + delta + total) % total;
      }
      this.ui.applyFocus(this.elList, this.focusIndex);
      this.updateSoftkeys();
    }

    select() {
      if (this.loading) return;

      const total = this.rowCount();
      if (total === 0 || this.focusIndex === -1) {
        this.focusInput();
        return;
      }

      if (!this.query) {
        const recent = this.recents[this.focusIndex];
        if (recent) this.runSearch(recent);
        return;
      }

      if (this.hasMore && this.focusIndex === this.items.length) {
        this.loadMore();
        return;
      }

      const item = this.items[this.focusIndex];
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

    jumpToDigit(digit) {
      const total = this.rowCount();
      if (total === 0) return;
      this.focusIndex = this.ui.jumpIndexForDigit(digit, total);
      this.ui.applyFocus(this.elList, this.focusIndex);
    }

    cycleType() {
      const index = TYPES.indexOf(this.type);
      this.type = TYPES[(index + 1) % TYPES.length];
      this.updateTypeBadge();
      if (this.query) {
        this.runSearch(this.query);
        return;
      }
      this.render();
      this.updateSoftkeys();
    }

    handleSoftLeft() {
      if (this.showingRecents()) {
        this.storage.clearRecentSearches();
        this.recents = [];
        this.focusIndex = -1;
        this.render();
        this.updateSoftkeys();
        this.app.showToast("Recent searches cleared.");
        return true;
      }
      this.cycleType();
      return true;
    }

    handleKeyDown(event) {
      if (this.isInputFocused()) {
        if (event.key === "Enter") {
          event.preventDefault();
          this.runSearchFromInput();
        } else if (
          event.key === "Backspace" ||
          event.key === "Escape" ||
          event.key === "ArrowUp" ||
          event.key === "ArrowDown" ||
          event.key === "SoftRight" ||
          event.key === "SoftLeft"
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
        this.moveFocus(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        this.moveFocus(1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        this.select();
      } else if (event.key === "Backspace" || event.key === "Escape") {
        if (this.items.length > 0 || this.query) {
          event.preventDefault();
          this.clearResults();
          return true;
        }
        return false;
      } else {
        return false;
      }
      return true;
    }
  }

  global.KaiTubeSearchView = KaiTubeSearchView;
})(window);
