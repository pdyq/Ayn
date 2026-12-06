(function (global) {
  "use strict";

  class KaiTubeChannelView {
    constructor(app) {
      this.app = app;
      this.storage = global.KaiTubeStorage;
      this.api = global.KaiTubeApi;
      this.ui = global.KaiTubeListUi;

      this.elList = document.getElementById("channel-list");
      this.elTitle = document.getElementById("channel-header-title");

      this.channel = null;
      this.items = [];
      this.focusIndex = 0;
      this.loading = false;
      this.abortController = null;
    }

    abortPending() {
      if (this.abortController) {
        try {
          this.abortController.abort();
        } catch (_err) {
          // Ignore
        }
        this.abortController = null;
      }
    }

    open(channel) {
      this.abortPending();
      this.channel = channel || null;
      this.items = [];
      this.focusIndex = 0;
      this.loading = Boolean(this.channel);

      if (this.elTitle) {
        this.elTitle.textContent = this.channel ? this.channel.name : "Channel";
      }
      this.render();
      this.updateSoftkeys();

      if (!this.channel || !this.channel.channelId) return;

      const controller = new AbortController();
      this.abortController = controller;
      const requestedId = this.channel.channelId;

      this.api
        .getChannelLatest(requestedId, this.channel.name, controller.signal)
        .then((items) => {
          if (!this.channel || this.channel.channelId !== requestedId) return;
          this.loading = false;
          this.items = (items || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
          this.render();
          this.updateSoftkeys();
        })
        .catch((err) => {
          if (err && err.name === "Aborted") return;
          if (!this.channel || this.channel.channelId !== requestedId) return;
          this.loading = false;
          this.render();
          this.updateSoftkeys();
          this.app.dialog.openAlert(
            this.api.friendlyMessage(err),
            "Channel Unavailable"
          );
        });
    }

    show() {
      this.render();
      this.updateSoftkeys();
    }

    hide() {
      this.abortPending();
    }

    isFollowing() {
      return Boolean(
        this.channel && this.storage.isSubscribed(this.channel.channelId)
      );
    }

    updateSoftkeys() {
      const label = this.isFollowing() ? "Unfollow" : "Follow";
      const left = this.channel ? label : "";
      this.app.softkeys.set(left, "SELECT", "Settings");
    }

    render() {
      if (!this.elList) return;
      this.ui.clearList(this.elList);

      if (this.loading) {
        this.elList.appendChild(this.ui.buildMessageRow("Loading videos..."));
        this.ui.applyFocus(this.elList, -1);
        return;
      }

      if (this.items.length === 0) {
        this.elList.appendChild(this.ui.buildMessageRow("No videos found."));
        this.ui.applyFocus(this.elList, -1);
        return;
      }

      this.focusIndex = Math.min(
        this.items.length - 1,
        Math.max(0, this.focusIndex)
      );
      this.items.forEach((item) => {
        this.elList.appendChild(this.ui.buildVideoRow(item, { hideChannel: true }));
      });
      this.ui.applyFocus(this.elList, this.focusIndex);
    }

    rowCount() {
      return this.ui.rowCount(this.elList);
    }

    moveFocus(delta) {
      const total = this.rowCount();
      if (total === 0) return;
      this.focusIndex = (this.focusIndex + delta + total) % total;
      this.ui.applyFocus(this.elList, this.focusIndex);
    }

    toggleFollow() {
      if (!this.channel || !this.channel.channelId) return;
      if (this.isFollowing()) {
        this.storage.removeSub(this.channel.channelId);
        this.app.showToast(`Unfollowed ${this.channel.name}`);
      } else {
        this.storage.addSub({
          ucid: this.channel.channelId,
          author: this.channel.name,
          avatarUrl: this.channel.thumb || ""
        });
        this.app.showToast(`Followed ${this.channel.name}`);
      }
      this.app.subscriptions.render();
      this.updateSoftkeys();
    }

    handleSoftLeft() {
      this.toggleFollow();
      return true;
    }

    handleSoftRight() {
      return false;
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
        const item = this.items[this.focusIndex];
        if (item) this.app.openWatch(item);
      } else if (
        event.key === "Backspace" ||
        event.key === "Escape"
      ) {
        event.preventDefault();
        this.abortPending();
        this.app.closeChannel();
      } else if (/^[0-9]$/.test(event.key)) {
        const total = this.rowCount();
        if (total > 0) {
          this.focusIndex = this.ui.jumpIndexForDigit(event.key, total);
          this.ui.applyFocus(this.elList, this.focusIndex);
        }
        event.preventDefault();
      } else {
        return false;
      }
      return true;
    }
  }

  global.KaiTubeChannelView = KaiTubeChannelView;
})(window);
