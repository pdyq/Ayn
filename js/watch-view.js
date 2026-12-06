(function (global) {
  "use strict";

  class KaiTubeWatchView {
    constructor(app) {
      this.app = app;
      this.storage = global.KaiTubeStorage;
      this.api = global.KaiTubeApi;

      this.elThumb = document.getElementById("watch-thumb");
      this.elDuration = document.getElementById("watch-duration");
      this.elTitle = document.getElementById("watch-title");
      this.elViews = document.getElementById("watch-views");
      this.elAvatar = document.getElementById("watch-avatar");
      this.elAvatarPlaceholder = document.getElementById("watch-avatar-placeholder");
      this.elAuthor = document.getElementById("watch-author");
      this.elSubs = document.getElementById("watch-subs");
      this.elCollabs = document.getElementById("watch-collabs");

      this.videoId = "";
      this.details = null;
      this.loading = false;
      this.resumeSec = 0;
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

    open(videoId, hint, options) {
      this.abortPending();
      const opts = options || {};
      this.videoId = String(videoId || "").trim();
      this.details = null;
      this.loading = Boolean(this.videoId);
      this.resumeSec = Math.max(0, Number(opts.resumeSec) || 0);

      const hintTitle = hint && hint.title ? hint.title : "";
      this.renderLoading(hintTitle);
      this.updateSoftkeys();

      if (!this.videoId) return;

      const controller = new AbortController();
      this.abortController = controller;
      const requestedId = this.videoId;

      this.api
        .getVideo(requestedId, this.storage.getRegion(), controller.signal)
        .then((details) => {
          if (this.videoId !== requestedId) return;
          this.loading = false;
          this.details = details;
          this.render();
          this.updateSoftkeys();
          this.maybeBackfillProfile(details);
        })
        .catch((err) => {
          if (err && err.name === "Aborted") return;
          if (this.videoId !== requestedId) return;
          this.loading = false;
          this.renderLoading(hintTitle);
          this.updateSoftkeys();
          this.app.dialog.openAlert(
            this.api.friendlyMessage(err),
            "Video Unavailable"
          );
        });
    }

    show() {
      if (this.loading) {
        this.renderLoading(this.details ? this.details.title : "");
      } else if (this.details) {
        this.render();
      }
      this.updateSoftkeys();
    }

    renderLoading(hintTitle) {
      if (this.elThumb) {
        this.elThumb.removeAttribute("src");
      }
      if (this.elDuration) this.elDuration.textContent = "";
      if (this.elTitle) this.elTitle.textContent = hintTitle || "Loading...";
      if (this.elViews) this.elViews.textContent = "";
      if (this.elAvatar) {
        this.elAvatar.removeAttribute("src");
        this.elAvatar.hidden = true;
      }
      if (this.elAvatarPlaceholder) this.elAvatarPlaceholder.hidden = false;
      if (this.elAuthor) this.elAuthor.textContent = "";
      if (this.elSubs) this.elSubs.textContent = "";
      if (this.elCollabs) this.elCollabs.hidden = true;
    }

    render() {
      const details = this.details;
      if (!details) return;

      if (this.elThumb) {
        if (details.thumb) this.elThumb.src = details.thumb;
        else this.elThumb.removeAttribute("src");
      }

      if (this.elDuration) {
        this.elDuration.textContent =
          details.lengthSeconds > 0
            ? global.KaiTubeApi.formatDuration(details.lengthSeconds)
            : details.liveNow
              ? "LIVE"
              : "";
      }

      if (this.elTitle) this.elTitle.textContent = details.title || "";

      const viewParts = [];
      if (details.viewCount > 0) {
        viewParts.push(
          `${global.KaiTubeApi.formatCount(details.viewCount)} views`
        );
      }
      if (details.publishedText) viewParts.push(details.publishedText);
      if (this.elViews) this.elViews.textContent = viewParts.join(" \u2022 ");

      if (this.elAvatar) {
        if (details.authorThumb) {
          this.elAvatar.src = details.authorThumb;
          this.elAvatar.hidden = false;
        } else {
          this.elAvatar.removeAttribute("src");
          this.elAvatar.hidden = true;
        }
      }
      if (this.elAvatarPlaceholder) {
        this.elAvatarPlaceholder.hidden = Boolean(details.authorThumb);
      }
      if (this.elAuthor) this.elAuthor.textContent = details.author || "";
      if (this.elSubs) this.elSubs.textContent = details.subCountText || "";
      if (this.elCollabs) this.elCollabs.hidden = true;
    }

    // Some responses only carry the author name; resolve the avatar and
    // subscriber label from the channel endpoint when they are missing.
    maybeBackfillProfile(details) {
      if (!details || !details.authorId) return;
      if (details.authorThumb && details.subCountText) return;
      this.api
        .getChannelInfo(details.authorId)
        .then((info) => {
          if (!this.details || this.details.videoId !== details.videoId) return;
          let changed = false;
          if (!this.details.authorThumb && info.thumb) {
            this.details.authorThumb = info.thumb;
            changed = true;
          }
          if (!this.details.subCountText && info.subCountText) {
            this.details.subCountText = info.subCountText;
            changed = true;
          }
          if (changed) this.render();
        })
        .catch(() => {});
    }

    isFollowing() {
      if (!this.details || !this.details.authorId) return false;
      return this.storage.isSubscribed(this.details.authorId);
    }

    toggleFollow() {
      const details = this.details;
      if (!details) return;
      if (!details.authorId) {
        this.app.showToast("Channel id is unavailable for this video.");
        return;
      }
      if (this.isFollowing()) {
        this.storage.removeSub(details.authorId);
        this.app.showToast(`Unfollowed ${details.author}`);
      } else {
        this.storage.addSub({
          ucid: details.authorId,
          author: details.author,
          avatarUrl: details.authorThumb
        });
        this.app.showToast(`Followed ${details.author}`);
      }
      this.updateSoftkeys();
    }

    play(options) {
      if (!this.details) return;
      const opts = options || {};
      this.app.playVideo(this.details, {
        autoplay: true,
        resumeSec: this.resumeSec,
        fullscreen: Boolean(opts.fullscreen)
      });
    }

    updateSoftkeys() {
      if (this.app.currentScreen !== "watch") return;
      if (!this.details) {
        this.app.softkeys.set("Back", "SELECT", "");
        return;
      }
      const left = this.isFollowing() ? "Unfollow" : "Follow";
      this.app.softkeys.set(left, "Play", "Fullscreen");
    }

    handleKeyDown(event) {
      if (event.key === "Enter") {
        event.preventDefault();
        this.play({ fullscreen: false });
      } else if (event.key === "SoftLeft") {
        event.preventDefault();
        this.toggleFollow();
      } else if (event.key === "SoftRight") {
        event.preventDefault();
        this.play({ fullscreen: true });
      } else if (
        event.key === "Backspace" ||
        event.key === "Escape"
      ) {
        event.preventDefault();
        this.abortPending();
        this.app.backToMain();
      } else {
        return false;
      }
      return true;
    }
  }

  global.KaiTubeWatchView = KaiTubeWatchView;
})(window);
