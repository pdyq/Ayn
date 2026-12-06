(function (global) {
  "use strict";

  class AynSubscriptions {
    constructor(app) {
      this.app = app;
      this.storage = global.AynStorage;
      this.api = global.AynApi;
      this.ui = global.AynListUi;

      this.elList = document.getElementById("subs-list");
      this.focusIndex = 0;
      this.editing = false;
      this.backfillAttempts = new Set();
    }

    show() {
      if (this.elList) this.elList.hidden = false;
      this.render();
      this.updateSoftkeys();
      this.backfillAvatars();
    }

    hide() {
      if (this.elList) this.elList.hidden = true;
      if (this.editing) {
        this.editing = false;
      }
    }

    updateSoftkeys() {
      const subs = this.storage.getSubs();
      const left = subs.length > 0 ? (this.editing ? "Remove" : "Edit") : "";
      const right = this.editing ? "Done" : "Settings";
      this.app.softkeys.set(left, "SELECT", right);
    }

    render() {
      if (!this.elList) return;
      this.ui.clearList(this.elList);

      const subs = this.storage.getSubs();
      if (subs.length === 0) {
        this.elList.appendChild(
          this.ui.buildMessageRow(
            "No followed creators yet. Follow one from a video."
          )
        );
        this.ui.applyFocus(this.elList, -1);
        this.updateSoftkeys();
        return;
      }

      this.focusIndex = Math.min(subs.length - 1, Math.max(0, this.focusIndex));
      subs.forEach((sub) => {
        this.elList.appendChild(
          this.ui.buildChannelRow({
            type: "channel",
            channelId: sub.ucid,
            name: sub.author,
            subs: "",
            description: "",
            thumb: sub.avatarUrl
          })
        );
      });
      this.ui.applyFocus(this.elList, this.focusIndex);
      this.updateSoftkeys();
    }

    // Repair followed channels stored without an avatar (followed before the
    // bridge/profile lookup existed). Small batches, cached in storage.
    backfillAvatars() {
      const subs = this.storage.getSubs();
      const missing = subs.filter(
        (sub) => !sub.avatarUrl && !this.backfillAttempts.has(sub.ucid)
      );
      missing.slice(0, 3).forEach((sub) => {
        this.backfillAttempts.add(sub.ucid);
        this.api
          .getChannelInfo(sub.ucid)
          .then((info) => {
            if (!info.thumb) return;
            this.storage.setSubAvatar(sub.ucid, info.thumb);
            if (
              this.app.currentScreen === "main" &&
              this.app.currentTab === "subscriptions"
            ) {
              this.render();
            }
          })
          .catch(() => {});
      });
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

    moveItem(delta) {
      const subs = this.storage.getSubs();
      const target = this.focusIndex + delta;
      if (target < 0 || target >= subs.length) return;
      this.storage.moveSub(this.focusIndex, delta);
      this.focusIndex = target;
      this.render();
    }

    toggleEdit() {
      if (this.editing) {
        this.editing = false;
      } else if (this.storage.getSubs().length > 0) {
        this.editing = true;
        this.focusIndex = Math.min(
          this.focusIndex,
          Math.max(0, this.storage.getSubs().length - 1)
        );
      }
      this.render();
      this.updateSoftkeys();
    }

    removeFocused() {
      const subs = this.storage.getSubs();
      const sub = subs[this.focusIndex];
      if (!sub) return;
      this.app.dialog.openConfirm(
        `Unfollow ${sub.author}?`,
        "Unfollow",
        () => {
          this.storage.removeSub(sub.ucid);
          this.focusIndex = Math.max(0, this.focusIndex - 1);
          if (this.storage.getSubs().length === 0) {
            this.editing = false;
          }
          this.render();
          this.app.showToast(`Unfollowed ${sub.author}`);
        }
      );
    }

    select() {
      if (this.editing) {
        this.editing = false;
        this.render();
        this.updateSoftkeys();
        return;
      }
      const subs = this.storage.getSubs();
      const sub = subs[this.focusIndex];
      if (!sub) return;
      this.app.openChannelVideos({
        channelId: sub.ucid,
        name: sub.author,
        thumb: sub.avatarUrl
      });
    }

    jumpToDigit(digit) {
      const total = this.rowCount();
      if (total === 0) return;
      this.focusIndex = this.ui.jumpIndexForDigit(digit, total);
      this.ui.applyFocus(this.elList, this.focusIndex);
    }

    handleSoftLeft() {
      if (this.editing) {
        this.removeFocused();
      } else {
        this.toggleEdit();
      }
      return true;
    }

    handleSoftRight() {
      if (!this.editing) return false;
      this.toggleEdit();
      return true;
    }

    handleKeyDown(event) {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (this.editing) this.moveItem(-1);
        else this.moveFocus(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        if (this.editing) this.moveItem(1);
        else this.moveFocus(1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        this.select();
      } else if (event.key === "Backspace" || event.key === "Escape") {
        if (!this.editing) return false;
        event.preventDefault();
        this.toggleEdit();
      } else {
        return false;
      }
      return true;
    }
  }

  global.AynSubscriptions = AynSubscriptions;
})(window);
