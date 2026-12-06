(function (global) {
  "use strict";

  class AynCommentsView {
    constructor(app) {
      this.app = app;
      this.api = global.AynApi;
      this.ui = global.AynListUi;

      this.elTitle = document.getElementById("watch-header-title");
      this.elList = document.getElementById("comments-list");

      this.videoId = "";
      this.comments = [];
      this.focusIndex = 0;
      this.sort = "top";
      this.continuation = "";
      this.base = "";
      this.commentCount = 0;
      this.loading = false;
      this.loadingMore = false;
      this.expired = false;
      this.abortController = null;
      this.expanded = new Set();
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

    isActivePage() {
      return (
        this.app.currentScreen === "watch" &&
        this.app.watchView &&
        this.app.watchView.page === "comments"
      );
    }

    showPage(videoId) {
      const id = String(videoId || "").trim();
      if (!id) return;
      if (this.videoId === id) {
        this.applyTitle();
        this.render();
        this.updateSoftkeys();
        return;
      }
      this.open(id);
    }

    open(videoId) {
      this.abortPending();
      this.videoId = String(videoId || "").trim();
      this.comments = [];
      this.focusIndex = 0;
      this.sort = "top";
      this.continuation = "";
      this.base = "";
      this.commentCount = 0;
      this.loading = Boolean(this.videoId);
      this.loadingMore = false;
      this.expired = false;
      this.expanded.clear();
      this.applyTitle();
      this.render();
      this.updateSoftkeys();
      if (!this.videoId) return;
      this.loadFirst();
    }

    show() {
      this.applyTitle();
      this.render();
      this.updateSoftkeys();
    }

    loadFirst() {
      const requestedId = this.videoId;
      if (!requestedId) return;
      this.abortPending();
      const controller = new AbortController();
      this.abortController = controller;
      this.loading = true;
      this.expired = false;
      this.render();
      this.updateSoftkeys();

      this.api
        .getComments(requestedId, { sort: this.sort }, controller.signal)
        .then((result) => {
          if (this.videoId !== requestedId) return;
          this.loading = false;
          this.comments = result.comments;
          this.continuation = result.continuation || "";
          this.base = result.base || "";
          this.commentCount = result.commentCount || 0;
          this.applyTitle();
          this.render();
          this.updateSoftkeys();
        })
        .catch((err) => {
          if (err && err.name === "Aborted") return;
          if (this.videoId !== requestedId) return;
          this.loading = false;
          this.comments = [];
          this.continuation = "";
          this.render();
          this.updateSoftkeys();
          this.app.dialog.openAlert(
            this.api.friendlyMessage(err),
            "Comments Unavailable"
          );
        });
    }

    loadMore() {
      if (
        !this.continuation ||
        this.loading ||
        this.loadingMore ||
        this.expired
      ) {
        return;
      }
      const requestedId = this.videoId;
      this.abortPending();
      const controller = new AbortController();
      this.abortController = controller;
      this.loadingMore = true;
      this.render();

      this.api
        .getComments(
          requestedId,
          {
            sort: this.sort,
            continuation: this.continuation,
            base: this.base
          },
          controller.signal
        )
        .then((result) => {
          if (this.videoId !== requestedId) return;
          this.loadingMore = false;
          this.comments = this.comments.concat(result.comments);
          this.continuation = result.continuation || "";
          if (result.commentCount) this.commentCount = result.commentCount;
          this.applyTitle();
          this.render();
        })
        .catch((err) => {
          if (err && err.name === "Aborted") return;
          if (this.videoId !== requestedId) return;
          this.loadingMore = false;
          if (err && err.status === 410) {
            this.expired = true;
            this.continuation = "";
          }
          this.render();
          this.app.dialog.openAlert(
            err && err.status === 410
              ? "Comments expired. Reopen them to refresh."
              : this.api.friendlyMessage(err),
            "Comments Unavailable"
          );
        });
    }

    applyTitle() {
      if (!this.elTitle) return;
      if (!this.isActivePage()) return;
      if (this.commentCount > 0) {
        this.elTitle.textContent = `Comments (${global.AynApi.formatCount(
          this.commentCount
        )})`;
      } else {
        this.elTitle.textContent = "Comments";
      }
    }

    updateSoftkeys() {
      if (!this.isActivePage()) return;
      const left = this.sort === "top" ? "Newest" : "Top";
      this.app.softkeys.set(left, "SELECT", "");
    }

    render() {
      if (!this.elList) return;
      this.ui.clearList(this.elList);

      if (this.loading) {
        this.elList.appendChild(this.ui.buildMessageRow("Loading comments..."));
        this.ui.applyFocus(this.elList, -1);
        return;
      }

      if (this.comments.length === 0) {
        this.elList.appendChild(
          this.ui.buildMessageRow(
            this.expired
              ? "Comments expired. Reopen them to refresh."
              : "No comments yet."
          )
        );
        this.ui.applyFocus(this.elList, -1);
        return;
      }

      this.comments.forEach((comment) => {
        this.elList.appendChild(
          this.ui.buildCommentRow(comment, {
            expanded: this.expanded.has(comment.commentId)
          })
        );
      });

      if (this.continuation && !this.expired) {
        this.elList.appendChild(
          this.ui.buildMoreRow(
            this.loadingMore ? "Loading comments..." : "More comments"
          )
        );
      }

      const total = this.rowCount();
      if (total > 0) {
        this.focusIndex = Math.min(
          total - 1,
          Math.max(0, this.focusIndex)
        );
      } else {
        this.focusIndex = 0;
      }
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

    jumpToDigit(digit) {
      const total = this.rowCount();
      if (total === 0) return;
      this.focusIndex = this.ui.jumpIndexForDigit(digit, total);
      this.ui.applyFocus(this.elList, this.focusIndex);
    }

    focusedRow() {
      if (!this.elList) return null;
      return this.elList.querySelectorAll(".kai-list-row")[this.focusIndex] || null;
    }

    toggleExpanded() {
      const row = this.focusedRow();
      if (!row || !row.classList.contains("kt-comment-row")) return;
      const id = row.dataset.commentId || "";
      row.classList.toggle("is-expanded");
      if (row.classList.contains("is-expanded")) {
        if (id) this.expanded.add(id);
      } else if (id) {
        this.expanded.delete(id);
      }
    }

    select() {
      if (this.loading) return;
      if (this.continuation && !this.expired && this.focusIndex >= this.comments.length) {
        this.loadMore();
        return;
      }
      this.toggleExpanded();
    }

    toggleSort() {
      this.sort = this.sort === "top" ? "new" : "top";
      this.comments = [];
      this.focusIndex = 0;
      this.continuation = "";
      this.base = "";
      this.commentCount = 0;
      this.expanded.clear();
      this.loadFirst();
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
      } else if (event.key === "SoftLeft") {
        event.preventDefault();
        this.toggleSort();
      } else if (event.key === "Backspace" || event.key === "Escape") {
        event.preventDefault();
        this.abortPending();
        this.app.watchView.showVideoPage();
      } else if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        this.jumpToDigit(event.key);
      } else {
        return false;
      }
      return true;
    }
  }

  global.AynCommentsView = AynCommentsView;
})(window);
