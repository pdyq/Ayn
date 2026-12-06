(function (global) {
  "use strict";

  class AynHistoryView {
    constructor(app) {
      this.app = app;
      this.storage = global.AynStorage;
      this.api = global.AynApi;
      this.ui = global.AynListUi;

      this.elList = document.getElementById("history-list");
      this.items = [];
      this.focusIndex = 0;
      this.editing = false;
    }

    show() {
      if (this.elList) this.elList.hidden = false;
      this.editing = false;
      this.refresh();
    }

    hide() {
      if (this.elList) this.elList.hidden = true;
    }

    rowTotal() {
      return this.items.length + (this.editing ? 1 : 0);
    }

    refresh() {
      this.items = this.storage.getHistory();
      if (this.items.length === 0) this.editing = false;
      this.focusIndex = Math.min(
        this.focusIndex,
        Math.max(0, this.rowTotal() - 1)
      );
      this.render();
      this.updateSoftkeys();
    }

    updateSoftkeys() {
      const left = this.items.length > 0 ? (this.editing ? "Remove" : "Edit") : "";
      const right = this.editing ? "Done" : "Settings";
      this.app.softkeys.set(left, "SELECT", right);
    }

    buildClearRow() {
      const row = document.createElement("div");
      row.className = "kai-list-row kt-clear-row";
      row.setAttribute("role", "button");

      const text = document.createElement("div");
      text.className = "kai-list-row-text";
      const primary = document.createElement("div");
      primary.className = "kai-list-row-primary";
      primary.textContent = "Clear all history";
      text.appendChild(primary);
      row.appendChild(text);

      return row;
    }

    render() {
      if (!this.elList) return;
      this.ui.clearList(this.elList);

      if (this.items.length === 0) {
        this.elList.appendChild(
          this.ui.buildMessageRow("Videos you play will appear here.")
        );
        this.ui.applyFocus(this.elList, -1);
        return;
      }

      this.items.forEach((entry) => {
        const item = {
          videoId: entry.videoId,
          title: entry.title,
          author: entry.author,
          lengthSeconds: entry.durationSec || 0,
          viewCount: 0,
          publishedText: "",
          thumb: entry.thumb,
          liveNow: false
        };
        const badgeText =
          entry.positionSec > 0
            ? global.AynApi.formatDuration(entry.positionSec)
            : "";
        this.elList.appendChild(
          this.ui.buildVideoRow(item, { badgeText, hideChannel: !entry.author })
        );
      });

      if (this.editing) {
        this.elList.appendChild(this.buildClearRow());
      }

      this.ui.applyFocus(this.elList, this.focusIndex);
    }

    rowCount() {
      return this.ui.rowCount(this.elList);
    }

    moveFocus(delta) {
      const total = this.rowCount();
      if (total === 0) {
        this.focusIndex = 0;
        return;
      }
      this.focusIndex = (this.focusIndex + delta + total) % total;
      this.ui.applyFocus(this.elList, this.focusIndex);
    }

    select() {
      if (this.editing) {
        this.removeFocused();
        return;
      }
      const entry = this.items[this.focusIndex];
      if (!entry) return;
      this.app.openWatchFromHistory(entry);
    }

    removeFocused() {
      if (this.focusIndex >= this.items.length) {
        this.confirmClearAll();
        return;
      }
      const entry = this.items[this.focusIndex];
      if (!entry) return;
      this.app.dialog.openConfirm(
        `Remove "${entry.title}" from history?`,
        "Remove",
        () => {
          this.items = this.storage.removeHistoryEntry(entry.videoId);
          if (this.items.length === 0) this.editing = false;
          this.focusIndex = Math.min(
            this.focusIndex,
            Math.max(0, this.rowTotal() - 1)
          );
          this.render();
          this.updateSoftkeys();
          this.app.showToast("Removed from history.");
        }
      );
    }

    confirmClearAll() {
      this.app.dialog.openConfirm(
        "Clear all watched history?",
        "Clear History",
        () => {
          this.storage.clearHistory();
          this.editing = false;
          this.focusIndex = 0;
          this.refresh();
          this.app.showToast("History cleared.");
        }
      );
    }

    jumpToDigit(digit) {
      const total = this.rowCount();
      if (total === 0) return;
      this.focusIndex = this.ui.jumpIndexForDigit(digit, total);
      this.ui.applyFocus(this.elList, this.focusIndex);
    }

    handleSoftLeft() {
      if (this.items.length === 0) return true;
      if (this.editing) {
        this.removeFocused();
        return true;
      }
      this.editing = true;
      this.focusIndex = Math.min(this.focusIndex, this.rowTotal() - 1);
      this.render();
      this.updateSoftkeys();
      return true;
    }

    handleSoftRight() {
      if (!this.editing) return false;
      this.editing = false;
      this.render();
      this.updateSoftkeys();
      return true;
    }

    handleKeyDown(event) {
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
        if (!this.editing) return false;
        event.preventDefault();
        this.editing = false;
        this.render();
        this.updateSoftkeys();
      } else {
        return false;
      }
      return true;
    }
  }

  global.AynHistoryView = AynHistoryView;
})(window);
