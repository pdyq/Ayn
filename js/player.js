(function (global) {
  "use strict";

  const SEEK_STEP_SEC = 10;
  const SAVE_INTERVAL_MS = 5000;

  // Muxed progressive itags: 18 = 360p mp4, 22 = 720p mp4, 36 = 180p 3gp,
  // 17 = 144p 3gp. No MSE on KaiOS, so only muxed streams can show video.
  // The selected quality is a preference: fall back to the closest available
  // muxed stream instead of silently dropping to audio.
  const VIDEO_QUALITY_ORDER = Object.freeze({
    "144": [17, 36, 18, 22],
    "240": [36, 17, 18, 22],
    "360": [18, 22, 36, 17]
  });
  const MUXED_FALLBACK_ORDER = Object.freeze([18, 36, 17, 22]);

  // Audio itags in preference order: 140 m4a, 139 m4a, 251 opus, 250, 249.
  const AUDIO_ITAG_ORDER = Object.freeze([140, 139, 251, 250, 249]);

  class AynPlayer {
    constructor(app) {
      this.app = app;
      this.storage = global.AynStorage;

      this.elVideo = document.getElementById("player-video");
      this.elAudio = document.getElementById("player-audio");
      this.elArt = document.getElementById("player-art");
      this.elArtImg = document.getElementById("player-art-img");
      this.elModeBadge = document.getElementById("player-mode-badge");
      this.elTitle = document.getElementById("player-title");
      this.elViews = document.getElementById("player-views");
      this.elAvatar = document.getElementById("player-avatar");
      this.elAvatarPlaceholder = document.getElementById(
        "player-avatar-placeholder"
      );
      this.elAuthor = document.getElementById("player-author");
      this.elSubs = document.getElementById("player-subs");
      this.elElapsed = document.getElementById("player-time-elapsed");
      this.elDuration = document.getElementById("player-time-duration");
      this.elProgressFill = document.getElementById("player-progress-fill");
      this.elProgressDot = document.getElementById("player-progress-dot");
      this.elTimeRow = document.getElementById("player-time-row");

      this.api = global.AynApi;

      this.details = null;
      this.mode = "video";
      this.currentItag = 0;
      this.currentFormat = null;
      this.proxyAttempts = 0;
      this.playing = false;
      this.ended = false;
      this.fullscreen = false;
      this.currentSec = 0;
      this.durationSec = 0;
      this.pendingSeekSec = null;
      this.saveTimer = null;

      this.bindMediaEvents(this.elVideo);
      this.bindMediaEvents(this.elAudio);
      this.bindLifecycle();
    }

    updateModeBadge() {
      if (!this.elModeBadge) return;
      if (this.mode === "audio") {
        this.elModeBadge.hidden = false;
        this.elModeBadge.textContent = "Audio";
      } else {
        this.elModeBadge.hidden = true;
      }
    }

    // Progress sits over the stage; show it only while playback is stopped.
    updateProgressVisibility() {
      if (!this.elTimeRow) return;
      this.elTimeRow.hidden = this.playing;
    }

    renderMeta(details) {
      const data = details || {};
      if (this.elTitle) this.elTitle.textContent = data.title || "";

      const viewParts = [];
      if (data.viewCount > 0) {
        viewParts.push(`${global.AynApi.formatCount(data.viewCount)} views`);
      }
      if (data.publishedText) viewParts.push(data.publishedText);
      if (this.elViews) this.elViews.textContent = viewParts.join(" \u2022 ");

      if (this.elAuthor) this.elAuthor.textContent = data.author || "";
      if (this.elSubs) this.elSubs.textContent = data.subCountText || "";
      if (this.elAvatar) {
        if (data.authorThumb) {
          this.elAvatar.src = data.authorThumb;
          this.elAvatar.hidden = false;
        } else {
          this.elAvatar.removeAttribute("src");
          this.elAvatar.hidden = true;
        }
      }
      if (this.elAvatarPlaceholder) {
        this.elAvatarPlaceholder.hidden = Boolean(data.authorThumb);
      }
    }

    maybeBackfillProfile(details) {
      if (!details || !details.authorId) return;
      if (details.authorThumb && details.subCountText) return;
      this.api
        .getChannelInfo(details.authorId)
        .then((info) => {
          if (!this.details || this.details.videoId !== details.videoId) return;
          if (!details.authorThumb && info.thumb) {
            details.authorThumb = info.thumb;
          }
          if (!details.subCountText && info.subCountText) {
            details.subCountText = info.subCountText;
          }
          this.renderMeta(details);
        })
        .catch(() => {});
    }

    bindLifecycle() {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.handleAppHidden();
      });
    }

    // Leaving the app always pauses playback.
    handleAppHidden() {
      this.savePositionNow();
      this.pause();
    }

    isKaiOS() {
      return /KAIOS/i.test(global.navigator ? global.navigator.userAgent : "");
    }

    activeElement() {
      return this.mode === "video" ? this.elVideo : this.elAudio;
    }

    applyPlaybackRate(mediaEl) {
      const el = mediaEl || this.activeElement();
      if (!el) return;
      const speed = Number(this.storage.getSpeed()) || 1;
      try {
        el.playbackRate = speed;
      } catch (_err) {
        // Ignore
      }
    }

    stepSpeed(delta) {
      const speeds = this.storage.SPEEDS || ["1"];
      const stored = String(this.storage.getSpeed());
      let index = speeds.indexOf(stored);
      if (index === -1) index = Math.max(0, speeds.indexOf("1"));
      const next = Math.max(0, Math.min(speeds.length - 1, index + delta));
      const value = speeds[next];
      if (value !== stored) this.storage.setSpeed(value);
      this.applyPlaybackRate();
      this.app.showToast(`Speed: ${value}x`);
    }

    bindMediaEvents(mediaEl) {
      if (!mediaEl) return;

      mediaEl.addEventListener("loadedmetadata", () => {
        if (mediaEl !== this.activeElement()) return;
        this.durationSec = Number.isFinite(mediaEl.duration)
          ? Math.max(0, mediaEl.duration)
          : this.details
            ? this.details.lengthSeconds
            : 0;
        if (this.pendingSeekSec !== null) {
          this.applySeek(this.pendingSeekSec);
          this.pendingSeekSec = null;
        }
        this.applyPlaybackRate(mediaEl);
        this.updateProgressUi();
      });

      mediaEl.addEventListener("playing", () => {
        if (mediaEl !== this.activeElement()) return;
        this.playing = true;
        this.ended = false;
        this.updateProgressVisibility();
        this.updateSoftkeys();
        this.startSaveTimer();
      });

      mediaEl.addEventListener("pause", () => {
        if (mediaEl !== this.activeElement()) return;
        if (!mediaEl.ended) {
          this.playing = false;
          this.updateProgressVisibility();
          this.updateSoftkeys();
          this.stopSaveTimer();
          this.savePositionNow();
        }
      });

      mediaEl.addEventListener("timeupdate", () => {
        if (mediaEl !== this.activeElement()) return;
        this.currentSec = mediaEl.currentTime || 0;
        if (
          Number.isFinite(mediaEl.duration) &&
          mediaEl.duration > 0 &&
          mediaEl.duration !== this.durationSec
        ) {
          this.durationSec = mediaEl.duration;
        }
        this.updateProgressUi();
      });

      mediaEl.addEventListener("ended", () => {
        if (mediaEl !== this.activeElement()) return;
        this.savePositionNow();
        this.stopSaveTimer();
        this.playing = false;
        this.ended = true;
        this.updateProgressVisibility();
        this.updateSoftkeys();
      });

      mediaEl.addEventListener("error", () => {
        if (mediaEl !== this.activeElement()) return;
        this.handleMediaError();
      });
    }

    pickVideoFormat(formats, quality) {
      const order = VIDEO_QUALITY_ORDER[quality] || VIDEO_QUALITY_ORDER["360"];
      for (let i = 0; i < order.length; i++) {
        const match = formats.find(
          (format) =>
            format.itag === order[i] &&
            format.url &&
            String(format.type || "").startsWith("video/") &&
            format.container !== "webm"
        );
        if (match) return match;
      }
      return this.pickMuxedBest(formats);
    }

    pickMuxedBest(formats) {
      const muxed = formats.filter(
        (format) =>
          format.url &&
          String(format.type || "").startsWith("video/") &&
          format.container !== "webm"
      );
      for (let i = 0; i < MUXED_FALLBACK_ORDER.length; i++) {
        const match = muxed.find(
          (format) => format.itag === MUXED_FALLBACK_ORDER[i]
        );
        if (match) return match;
      }
      return muxed.length > 0 ? muxed[0] : null;
    }

    // Lowest-bandwidth muxed stream for audio-only playback.
    pickMuxedSmallest(formats) {
      const muxed = formats.filter(
        (format) =>
          format.url &&
          String(format.type || "").startsWith("video/") &&
          format.container !== "webm"
      );
      const order = [17, 36, 18, 22];
      for (let i = 0; i < order.length; i++) {
        const match = muxed.find((format) => format.itag === order[i]);
        if (match) return match;
      }
      return muxed.length > 0 ? muxed[0] : null;
    }

    pickAudioFormat(formats) {
      const audio = formats.filter(
        (format) =>
          format.url && String(format.type || "").startsWith("audio/")
      );
      if (audio.length === 0) return null;
      for (let i = 0; i < AUDIO_ITAG_ORDER.length; i++) {
        const match = audio.find((format) => format.itag === AUDIO_ITAG_ORDER[i]);
        if (match) return match;
      }
      return audio[0];
    }

    // Audio-only mode plays a muxed stream and ignores its video track.
    // Adaptive audio URLs from the bridge/Invidious often lack the googlevideo
    // "n" throttle token, and googlevideo then rejects the open/mid-file Range
    // requests a media element makes (403 after the first chunk). Muxed URLs
    // carry the token and accept any Range, so prefer the smallest muxed
    // stream; only fall back to adaptive audio if no muxed stream exists.
    resolveAudioFormat(details) {
      const muxed = details.formatStreams || [];
      const adaptive = details.adaptiveFormats || [];
      return this.pickMuxedSmallest(muxed) || this.pickAudioFormat(adaptive);
    }

    load(details, opts) {
      const options = opts || {};
      this.stop();
      this.exitFullscreen();
      this.details = details;
      this.mode = "video";
      this.currentSec = 0;
      this.currentItag = 0;
      this.currentFormat = null;
      this.proxyAttempts = 0;
      this.playing = false;
      this.ended = false;
      this.updateProgressVisibility();
      this.durationSec = details.lengthSeconds || 0;
      this.pendingSeekSec = Math.max(0, Number(options.resumeSec) || 0);

      this.renderMeta(details);
      this.maybeBackfillProfile(details);

      const quality = this.storage.getQuality();
      const videoFormat =
        quality === "audio"
          ? null
          : this.pickVideoFormat(details.formatStreams || [], quality);
      const audioFormat = this.resolveAudioFormat(details);

      this.elArtImg.src = details.thumb || "";
      this.elArtImg.alt = "";

      if (videoFormat && videoFormat.url) {
        this.mode = "video";
        this.currentItag = videoFormat.itag;
        this.currentFormat = videoFormat;
        this.elArt.hidden = true;
        this.elVideo.hidden = false;
        if (details.thumb) this.elVideo.poster = details.thumb;
        this.elAudio.removeAttribute("src");
        this.elVideo.src = videoFormat.url;
      } else if (audioFormat && audioFormat.url) {
        this.mode = "audio";
        this.currentItag = audioFormat.itag;
        this.currentFormat = audioFormat;
        this.elArt.hidden = false;
        this.elVideo.hidden = true;
        this.elVideo.removeAttribute("src");
        this.elAudio.src = audioFormat.url;
      } else {
        this.mode = "video";
        this.elArt.hidden = true;
        this.elVideo.hidden = false;
        this.elVideo.removeAttribute("src");
        this.elAudio.removeAttribute("src");
      }

      this.updateModeBadge();
      this.updateProgressUi();
      this.saveInitialHistoryEntry();

      if (options.fullscreen && this.mode === "video") {
        this.enterFullscreen();
      }
      this.updateSoftkeys();

      if (options.autoplay !== false) {
        this.play();
      }
    }

    play() {
      const mediaEl = this.activeElement();
      if (!mediaEl || !mediaEl.src) {
        this.app.showToast("No playable stream on this server.");
        this.app.showScreen("watch");
        return;
      }
      if (this.ended || (this.durationSec > 0 && this.currentSec >= this.durationSec - 1)) {
        try {
          mediaEl.currentTime = 0;
        } catch (_err) {
          // Ignore
        }
        this.ended = false;
        this.currentSec = 0;
      }
      this.applyPlaybackRate(mediaEl);
      const promise = mediaEl.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {
          this.playing = false;
          this.updateSoftkeys();
          this.app.showToast("Playback failed.");
        });
      }
    }

    pause() {
      const mediaEl = this.activeElement();
      if (!mediaEl) return;
      try {
        mediaEl.pause();
      } catch (_err) {
        // Ignore
      }
    }

    togglePlay() {
      if (this.playing) {
        this.pause();
      } else {
        this.play();
      }
    }

    stop() {
      this.stopSaveTimer();
      this.savePositionNow();
      [this.elVideo, this.elAudio].forEach((mediaEl) => {
        if (!mediaEl) return;
        try {
          mediaEl.pause();
          mediaEl.removeAttribute("src");
          mediaEl.load();
        } catch (_err) {
          // Ignore
        }
      });
      this.playing = false;
      this.currentSec = 0;
      this.updateProgressVisibility();
    }

    applySeek(targetSec) {
      const mediaEl = this.activeElement();
      if (!mediaEl) return;
      const max = this.durationSec > 0 ? this.durationSec - 1 : Infinity;
      const safeTarget = Math.max(0, Math.min(Number(targetSec) || 0, max));
      try {
        mediaEl.currentTime = safeTarget;
        this.currentSec = safeTarget;
        this.updateProgressUi();
      } catch (_err) {
        // Seeking can fail on restricted streams; ignore.
      }
    }

    seekBy(delta) {
      this.applySeek(this.currentSec + delta);
    }

    switchToAudio() {
      if (!this.details) return false;
      const audioFormat = this.resolveAudioFormat(this.details);
      if (!audioFormat || !audioFormat.url) return false;
      const position = this.currentSec;
      this.mode = "audio";
      this.currentItag = audioFormat.itag;
      this.currentFormat = audioFormat;
      this.proxyAttempts = 0;
      this.elArt.hidden = false;
      this.elVideo.hidden = true;
      try {
        this.elVideo.pause();
      } catch (_err) {
        // Ignore
      }
      this.elVideo.removeAttribute("src");
      this.elAudio.src = audioFormat.url;
      this.pendingSeekSec = position;
      this.updateModeBadge();
      return true;
    }

    switchToVideo() {
      if (!this.details) return false;
      const quality = this.storage.getQuality();
      const videoFormat = this.pickVideoFormat(
        this.details.formatStreams || [],
        quality
      );
      if (!videoFormat || !videoFormat.url) return false;
      const position = this.currentSec;
      this.mode = "video";
      this.currentItag = videoFormat.itag;
      this.currentFormat = videoFormat;
      this.proxyAttempts = 0;
      this.elArt.hidden = true;
      this.elVideo.hidden = false;
      try {
        this.elAudio.pause();
      } catch (_err) {
        // Ignore
      }
      this.elAudio.removeAttribute("src");
      this.elVideo.src = videoFormat.url;
      this.pendingSeekSec = position;
      this.updateModeBadge();
      return true;
    }

    toggleAudioOnly() {
      if (!this.details) return;
      if (this.mode === "video") {
        if (!this.switchToAudio()) {
          this.app.showToast("No audio stream available.");
          return;
        }
        if (this.fullscreen) this.exitFullscreen();
        this.app.showToast("Audio");
        this.play();
      } else {
        if (!this.switchToVideo()) {
          this.app.showToast("No video stream available.");
          return;
        }
        this.app.showToast("Video");
        this.play();
      }
      this.updateSoftkeys();
    }

    enterFullscreen() {
      if (this.mode !== "video") return;
      this.fullscreen = true;
      if (this.isKaiOS()) {
        if (this.app.els.appRoot) {
          this.app.els.appRoot.classList.add("is-landscape");
        }
      } else {
        const request =
          this.elVideo.requestFullscreen ||
          this.elVideo.webkitRequestFullscreen;
        if (request) {
          try {
            const result = request.call(this.elVideo);
            if (result && typeof result.catch === "function") {
              result.catch(() => {});
            }
          } catch (_err) {
            // Ignore
          }
        }
        try {
          if (global.screen && global.screen.orientation && global.screen.orientation.lock) {
            const locked = global.screen.orientation.lock("landscape");
            if (locked && typeof locked.catch === "function") {
              locked.catch(() => {});
            }
          }
        } catch (_err) {
          // Ignore
        }
      }
      this.app.showToast("Press Back to exit fullscreen");
      this.updateSoftkeys();
    }

    exitFullscreen() {
      this.fullscreen = false;
      if (this.app.els.appRoot) {
        this.app.els.appRoot.classList.remove("is-landscape");
      }
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          const result = document.exitFullscreen();
          if (result && typeof result.catch === "function") {
            result.catch(() => {});
          }
        }
      } catch (_err) {
        // Ignore
      }
      try {
        if (global.screen && global.screen.orientation && global.screen.orientation.unlock) {
          global.screen.orientation.unlock();
        }
      } catch (_err) {
        // Ignore
      }
      this.updateSoftkeys();
    }

    toggleFullscreen() {
      if (this.mode !== "video") return;
      if (this.fullscreen) {
        this.exitFullscreen();
      } else {
        this.enterFullscreen();
      }
    }

    proxyStreamUrl(videoId, format) {
      if (this.app.storage.getMode() !== "bridge") return null;
      const bridge = this.app.instances
        ? this.app.instances.getBridgeBase()
        : null;
      if (!bridge || !videoId) return null;

      if (format && format.proxyUrl) {
        const raw = format.proxyUrl;
        if (/^https?:\/\//i.test(raw)) return raw;
        return raw.startsWith("/") ? `${bridge}${raw}` : `${bridge}/${raw}`;
      }
      const itag = format ? format.itag : 0;
      if (!itag) return null;
      return `${bridge}/api/v1/latest_version?id=${encodeURIComponent(
        videoId
      )}&itag=${itag}`;
    }

    handleMediaError() {
      if (!this.details) {
        this.app.showToast("Playback failed. Try another video or server.");
        return;
      }

      // First failure: retry the same format through the bridge proxy, which
      // refreshes the stream URL and bypasses local blocking of googlevideo.
      const proxy = this.proxyStreamUrl(
        this.details.videoId,
        this.currentFormat || { itag: this.currentItag }
      );
      if (proxy && this.proxyAttempts === 0) {
        this.proxyAttempts++;
        this.app.showToast("Retrying via bridge...");
        const mediaEl = this.activeElement();
        mediaEl.src = proxy;
        this.play();
        return;
      }

      if (this.mode === "video") {
        if (this.switchToAudio()) {
          this.app.showToast("Video failed. Playing audio.");
          this.play();
          return;
        }
      }
      this.app.showToast("Playback failed. Try another video or server.");
    }

    updateProgressUi() {
      if (this.elElapsed) {
        this.elElapsed.textContent = global.AynApi.formatDuration(
          this.currentSec
        );
      }
      if (this.elDuration) {
        this.elDuration.textContent = global.AynApi.formatDuration(
          this.durationSec
        );
      }
      const percent =
        this.durationSec > 0
          ? Math.max(
              0,
              Math.min(100, (this.currentSec / this.durationSec) * 100)
            )
          : 0;
      if (this.elProgressFill) {
        this.elProgressFill.style.width = `${percent.toFixed(1)}%`;
      }
      if (this.elProgressDot) {
        this.elProgressDot.style.left = `${percent.toFixed(1)}%`;
      }
    }

    updateSoftkeys() {
      if (this.app.currentScreen !== "player") return;
      const left = this.mode === "audio" ? "Video" : "Audio";
      const center = this.ended ? "REPLAY" : this.playing ? "PAUSE" : "PLAY";
      const right =
        this.mode === "audio" ? "" : this.fullscreen ? "Exit full" : "Fullscreen";
      this.app.softkeys.set(left, center, right);
    }

    startSaveTimer() {
      this.stopSaveTimer();
      this.saveTimer = global.setInterval(
        () => this.savePositionNow(),
        SAVE_INTERVAL_MS
      );
    }

    stopSaveTimer() {
      if (this.saveTimer !== null) {
        global.clearInterval(this.saveTimer);
        this.saveTimer = null;
      }
    }

    saveInitialHistoryEntry() {
      if (!this.details) return;
      this.storage.updateHistory({
        videoId: this.details.videoId,
        title: this.details.title,
        author: this.details.author,
        thumb: this.details.thumb,
        positionSec: 0,
        durationSec: this.durationSec
      });
    }

    savePositionNow() {
      if (!this.details) return;
      this.storage.updateHistory({
        videoId: this.details.videoId,
        title: this.details.title,
        author: this.details.author,
        thumb: this.details.thumb,
        positionSec: Math.floor(this.currentSec),
        durationSec: Math.floor(this.durationSec)
      });
    }

    show() {
      this.updateProgressUi();
      this.updateSoftkeys();
    }

    handleKeyDown(event) {
      const flip = this.fullscreen && this.storage.getFlipFullscreen();
      if (event.key === "Enter") {
        event.preventDefault();
        this.togglePlay();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (flip) this.stepSpeed(-1);
        else this.seekBy(-SEEK_STEP_SEC);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (flip) this.stepSpeed(1);
        else this.seekBy(SEEK_STEP_SEC);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (flip) this.seekBy(-SEEK_STEP_SEC);
        else this.stepSpeed(1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        if (flip) this.seekBy(SEEK_STEP_SEC);
        else this.stepSpeed(-1);
      } else if (event.key === "SoftLeft") {
        event.preventDefault();
        this.toggleAudioOnly();
      } else if (event.key === "SoftRight") {
        event.preventDefault();
        if (this.mode !== "audio") this.toggleFullscreen();
      } else if (event.key === "Backspace" || event.key === "Escape") {
        event.preventDefault();
        if (this.fullscreen) {
          this.exitFullscreen();
          return true;
        }
        this.savePositionNow();
        this.app.showScreen("watch");
      } else {
        return false;
      }
      return true;
    }
  }

  global.AynPlayer = AynPlayer;
})(window);
