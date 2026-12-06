(function (global) {
  "use strict";

  class KaiTubeDialogController {
    constructor(app) {
      this.app = app;
      this.openState = false;
      this.isConfirm = false;
      this.onConfirm = null;
      this.onCancel = null;
      this.previousSoftkeys = { left: "", center: "SELECT", right: "" };
      this.elBackdrop = document.getElementById("kai-dialog-backdrop");
      this.elTitle = document.getElementById("kai-dialog-title");
      this.elMessage = document.getElementById("kai-dialog-message");
    }

    isOpen() {
      return this.openState;
    }

    openAlert(message, title) {
      this._open(message, title, null, null, null);
    }

    openConfirm(message, title, onConfirm, onCancel, confirmLabel) {
      this._open(
        message,
        title,
        onConfirm || null,
        onCancel || null,
        confirmLabel || "OK"
      );
    }

    _open(message, title, onConfirm, onCancel, confirmLabel) {
      if (!this.elBackdrop) return;
      if (!this.openState) {
        this.previousSoftkeys = this.app.softkeys.get();
      }
      this.openState = true;
      this.isConfirm = Boolean(onConfirm);
      this.onConfirm = onConfirm || null;
      this.onCancel = onCancel || null;
      this.confirmLabel = confirmLabel || "OK";
      if (this.elTitle) this.elTitle.innerText = title || "KaiTube";
      if (this.elMessage) this.elMessage.innerText = message;
      this.elBackdrop.hidden = false;
      if (this.isConfirm) {
        this.app.softkeys.set("Cancel", "", this.confirmLabel);
      } else {
        this.app.softkeys.set("", "OK", "");
      }
    }

    close() {
      if (!this.openState || !this.elBackdrop) return;
      this.openState = false;
      this.isConfirm = false;
      this.onConfirm = null;
      this.onCancel = null;
      this.elBackdrop.hidden = true;
      this.app.softkeys.set(
        this.previousSoftkeys.left,
        this.previousSoftkeys.center,
        this.previousSoftkeys.right
      );
    }

    handleKeyDown(event) {
      if (!this.openState) return false;

      if (event.key === "Enter" || event.key === "SoftRight") {
        event.preventDefault();
        if (this.isConfirm && this.onConfirm) {
          const handler = this.onConfirm;
          this.close();
          handler();
        } else {
          this.close();
        }
      } else if (event.key === "SoftLeft") {
        event.preventDefault();
        if (this.isConfirm && this.onCancel) {
          const handler = this.onCancel;
          this.close();
          handler();
        } else {
          this.close();
        }
      } else if (event.key === "Backspace" || event.key === "Escape") {
        event.preventDefault();
        if (this.isConfirm && this.onCancel) {
          const handler = this.onCancel;
          this.close();
          handler();
        } else {
          this.close();
        }
      } else if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)
      ) {
        event.preventDefault();
      }
      return true;
    }
  }

  global.KaiTubeDialogController = KaiTubeDialogController;
})(window);
