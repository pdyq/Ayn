(function (global) {
  "use strict";

  const DEFAULT_TIMEOUT_MS = 25000;
  const BRIDGE_TIMEOUT_MS = 30000;
  const SEARCH_PAGE_SIZE = 20;
  const SEARCH_MAX_PAGES = 5;

  class KaiTubeApiError extends Error {
    constructor(name, message, base) {
      super(message);
      this.name = name;
      this.base = base || "";
    }
  }

  function absolutizeUrl(url, base) {
    if (!url) return "";
    const raw = String(url);
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith("//")) return "https:" + raw;
    if (raw.startsWith("/")) return base + raw;
    return raw;
  }

  function pickThumb(thumbs, preferredQuality) {
    if (!Array.isArray(thumbs) || thumbs.length === 0) return "";
    const ordered = [];
    const wanted = preferredQuality || "medium";
    const byQuality = thumbs.filter(
      (t) => t && t.quality === wanted && t.url
    );
    if (byQuality.length > 0) ordered.push(byQuality[0]);
    const byWidth = thumbs
      .filter((t) => t && t.url && Number(t.width) > 0)
      .sort((a, b) => Number(a.width) - Number(b.width));
    const first = thumbs.find((t) => t && t.url);
    if (byWidth.length > 0) ordered.push(byWidth[0]);
    if (first) ordered.push(first);
    return ordered.length > 0 ? ordered[0].url : "";
  }

  function formatCount(value) {
    const count = Number(value);
    if (!Number.isFinite(count) || count <= 0) return "";
    if (count >= 1000000000) {
      return (count / 1000000000).toFixed(count >= 10000000000 ? 0 : 1) + "B";
    }
    if (count >= 1000000) {
      return (count / 1000000).toFixed(count >= 10000000 ? 0 : 1) + "M";
    }
    if (count >= 1000) {
      return (count / 1000).toFixed(count >= 10000 ? 0 : 1) + "K";
    }
    return String(count);
  }

  function formatDuration(totalSeconds) {
    const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${minutes}:${String(secs).padStart(2, "0")}`;
  }

  function ageText(epochSeconds) {
    const seconds = Number(epochSeconds);
    if (!Number.isFinite(seconds) || seconds <= 0) return "";
    const delta = Math.max(0, Math.floor(Date.now() / 1000) - seconds);
    const minutes = Math.floor(delta / 60);
    const hours = Math.floor(delta / 3600);
    const days = Math.floor(delta / 86400);
    if (days >= 365) {
      const years = Math.floor(days / 365);
      return years === 1 ? "1 year ago" : `${years} years ago`;
    }
    if (days >= 30) {
      const months = Math.floor(days / 30);
      return months === 1 ? "1 month ago" : `${months} months ago`;
    }
    if (days > 0) return days === 1 ? "1 day ago" : `${days} days ago`;
    if (hours > 0) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
    if (minutes > 0) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
    return "just now";
  }

  function channelIdFromUrl(url) {
    if (!url) return "";
    const match = /channel\/([A-Za-z0-9_-]+)/.exec(String(url));
    return match ? match[1] : "";
  }

  function normalizeVideoItem(raw, base, channelNameFallback) {
    if (!raw || typeof raw !== "object") return null;
    const videoId = String(raw.videoId || "").trim();
    if (!videoId) return null;

    const publishedText =
      String(raw.publishedText || "") || ageText(raw.published);
    const published = Number(raw.published) || 0;
    const ts = published > 0 ? published : Math.floor(Date.parse(publishedText) / 1000) || 0;

    const item = {
      type: "video",
      videoId,
      title: String(raw.title || ""),
      author: String(raw.author || channelNameFallback || ""),
      authorId: String(raw.authorId || channelIdFromUrl(raw.authorUrl) || ""),
      lengthSeconds: Math.max(0, Number(raw.lengthSeconds) || 0),
      viewCount: Number(raw.viewCount) || 0,
      viewCountText: String(raw.viewCountText || ""),
      published,
      publishedText,
      ts,
      liveNow: Boolean(raw.liveNow),
      thumb: ""
    };

    item.thumb = absolutizeUrl(pickThumb(raw.videoThumbnails), base);
    return item;
  }

  function normalizeChannelItem(raw, base) {
    if (!raw || typeof raw !== "object") return null;
    const channelId = String(raw.authorId || "").trim();
    const name = String(raw.author || raw.name || "").trim();
    if (!channelId || !name) return null;

    const subCount = Number(raw.subCount) || 0;
    return {
      type: "channel",
      channelId,
      name,
      subs: formatCount(subCount),
      subCountText: String(raw.subCountText || ""),
      description: String(raw.description || ""),
      thumb: absolutizeUrl(pickThumb(raw.authorThumbnails), base)
    };
  }

  function normalizeSearchResults(json, base) {
    const items = [];
    if (!Array.isArray(json)) return { items, hasMore: false };

    for (let i = 0; i < json.length; i++) {
      const raw = json[i];
      if (!raw || typeof raw !== "object") continue;
      const type = String(raw.type || "");
      if (type === "channel") {
        const channel = normalizeChannelItem(raw, base);
        if (channel) items.push(channel);
      } else if (type === "playlist") {
        // Playlists are out of scope for v1; skip.
        continue;
      } else {
        const video = normalizeVideoItem(raw, base);
        if (video) items.push(video);
      }
    }

    return { items, hasMore: items.length >= SEARCH_PAGE_SIZE };
  }

  function normalizeFormat(format, base) {
    if (!format || typeof format !== "object") return null;
    const url = absolutizeUrl(format.url, base);
    if (!url) return null;
    const normalized = {
      itag: Number(format.itag) || 0,
      url,
      type: String(format.type || ""),
      container: String(format.container || "").toLowerCase(),
      qualityLabel: String(format.qualityLabel || ""),
      bitrate: Number(format.bitrate) || 0
    };
    // Bridges issue short-lived signed proxy URLs per stream; keep them so the
    // player can retry through the proxy when direct playback fails.
    if (format.proxyUrl) {
      normalized.proxyUrl = absolutizeUrl(format.proxyUrl, base);
    }
    return normalized;
  }

  function normalizeVideoDetails(json, base) {
    if (!json || typeof json !== "object") {
      throw new KaiTubeApiError("InvalidData", "Video data is missing or malformed", base);
    }

    const videoId = String(json.videoId || "").trim();
    if (!videoId) {
      throw new KaiTubeApiError("InvalidData", "Video data is missing or malformed", base);
    }

    const recommended = Array.isArray(json.recommendedVideos)
      ? json.recommendedVideos
          .map((raw) => normalizeVideoItem(raw, base))
          .filter(Boolean)
      : [];

    return {
      videoId,
      title: String(json.title || ""),
      description: String(json.description || ""),
      author: String(json.author || ""),
      authorId: String(json.authorId || channelIdFromUrl(json.authorUrl) || ""),
      authorThumb: absolutizeUrl(pickThumb(json.authorThumbnails), base),
      subCountText: String(json.subCountText || ""),
      viewCount: Number(json.viewCount) || 0,
      likeCount: Number(json.likeCount) || 0,
      publishedText: String(json.publishedText || ""),
      lengthSeconds: Math.max(0, Number(json.lengthSeconds) || 0),
      liveNow: Boolean(json.liveNow),
      thumb: absolutizeUrl(pickThumb(json.videoThumbnails, "high"), base),
      recommendedVideos: recommended,
      formatStreams: (Array.isArray(json.formatStreams) ? json.formatStreams : [])
        .map((format) => normalizeFormat(format, base))
        .filter(Boolean),
      adaptiveFormats: (Array.isArray(json.adaptiveFormats) ? json.adaptiveFormats : [])
        .map((format) => normalizeFormat(format, base))
        .filter(Boolean),
      hlsUrl: absolutizeUrl(json.hlsUrl, base)
    };
  }

  function normalizeChannelLatest(json, base, channelName) {
    if (!Array.isArray(json)) return [];
    return json
      .map((raw) => normalizeVideoItem(raw, base, channelName))
      .filter(Boolean);
  }

  function normalizeComment(raw) {
    if (!raw || typeof raw !== "object") return null;
    const author = String(raw.author || "").trim();
    const content = String(raw.content || "").trim();
    if (!author && !content) return null;
    return {
      commentId: String(raw.commentId || ""),
      author,
      authorId: String(raw.authorId || ""),
      content,
      publishedText: String(raw.publishedText || "") || ageText(raw.published),
      likeCount: Math.max(0, Number(raw.likeCount) || 0),
      isPinned: Boolean(raw.isPinned),
      isOwner: Boolean(raw.authorIsChannelOwner),
      replyCount: Math.max(0, Number(raw.replyCount) || 0)
    };
  }

  function normalizeComments(json) {
    const obj = json && typeof json === "object" ? json : {};
    const comments = (Array.isArray(obj.comments) ? obj.comments : [])
      .map(normalizeComment)
      .filter(Boolean);
    return {
      commentCount: Math.max(0, Number(obj.commentCount) || 0),
      comments,
      continuation: String(obj.continuation || "")
    };
  }

  function classifyStatus(status) {
    if (status === 404) {
      return new KaiTubeApiError("NotFound", "This item could not be found.", "");
    }
    if (status === 403) {
      return new KaiTubeApiError(
        "AuthBlocked",
        "This server is currently blocked by YouTube.",
        ""
      );
    }
    if (status === 429 || status >= 500) {
      return new KaiTubeApiError(
        "RateLimited",
        `This server is overloaded (HTTP ${status}).`,
        ""
      );
    }
    return new KaiTubeApiError("HTTPError", `Server error (HTTP ${status}).`, "");
  }

  function buildUrl(base, path, params) {
    const query = [];
    if (params && typeof params === "object") {
      Object.keys(params).forEach((key) => {
        const value = params[key];
        if (value === undefined || value === null || value === "") return;
        query.push(
          `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
        );
      });
    }
    return `${base}${path}${query.length ? "?" + query.join("&") : ""}`;
  }

  async function fetchOnce(base, path, params, callerSignal) {
    const url = buildUrl(base, path, params);
    const controller = new AbortController();
    const timeoutMs =
      params && params._timeoutMs ? params._timeoutMs : DEFAULT_TIMEOUT_MS;
    const timer = global.setTimeout(() => controller.abort(), timeoutMs);

    const onCallerAbort = () => controller.abort();
    if (callerSignal) {
      if (callerSignal.aborted) controller.abort();
      else callerSignal.addEventListener("abort", onCallerAbort);
    }

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        const err = classifyStatus(response.status);
        err.base = base;
        err.status = response.status;
        throw err;
      }

      const json = await response.json();
      return { json, base };
    } catch (err) {
      if (err instanceof KaiTubeApiError) throw err;
      if (err && err.name === "AbortError") {
        if (callerSignal && callerSignal.aborted) {
          const aborted = new KaiTubeApiError(
            "Aborted",
            "Request cancelled",
            base
          );
          aborted.status = 0;
          throw aborted;
        }
        const timedOut = new KaiTubeApiError(
          "InstanceDown",
          "This server did not respond in time.",
          base
        );
        timedOut.status = 0;
        throw timedOut;
      }
      const down = new KaiTubeApiError(
        "InstanceDown",
        "This server could not be reached.",
        base
      );
      down.status = 0;
      throw down;
    } finally {
      global.clearTimeout(timer);
      if (callerSignal) {
        callerSignal.removeEventListener("abort", onCallerAbort);
      }
    }
  }

  async function request(path, params, callerSignal, options) {
    const instances = global.KaiTubeInstances;
    const bridge = instances.getBridgeBase();
    // Continuation tokens are only valid on the backend that issued them, so
    // comment paging pins to that base and never falls back mid-list.
    const pinnedBase =
      options && options.base ? String(options.base).trim() : "";
    const bases = pinnedBase ? [pinnedBase] : instances.getOrderedBases();
    let lastError = null;
    let triedAny = false;

    for (let i = 0; i < bases.length; i++) {
      const base = bases[i];
      const isBridge = Boolean(bridge) && base === bridge;
      triedAny = true;
      const attemptParams =
        isBridge ? Object.assign({}, params || {}, { _timeoutMs: BRIDGE_TIMEOUT_MS }) : params;
      try {
        const result = await fetchOnce(base, path, attemptParams, callerSignal);
        if (isBridge) {
          instances.markBridgeUp();
        } else {
          instances.markUp(base);
        }
        return result;
      } catch (err) {
        if (err && err.name === "Aborted") {
          throw err;
        }
        if (err && err.name === "NotFound") {
          throw err;
        }
        lastError = err;
        if (
          err &&
          (err.name === "AuthBlocked" ||
            err.name === "RateLimited" ||
            err.name === "InstanceDown")
        ) {
          if (isBridge) {
            instances.markBridgeDown();
          } else {
            instances.markDown(base);
          }
        }
      }
    }

    if (!triedAny) {
      throw new KaiTubeApiError(
        "NoInstances",
        "No video servers are configured. Check Settings.",
        ""
      );
    }

    if (pinnedBase) {
      throw (
        lastError ||
        new KaiTubeApiError(
          "InstanceDown",
          "This server could not be reached.",
          pinnedBase
        )
      );
    }

    const bridgeMode = instances.isBridgeMode ? instances.isBridgeMode() : true;
    const allDown = new KaiTubeApiError(
      "AllDown",
      bridgeMode
        ? "The bridge could not serve this request right now. Try again later, or switch Mode to Invidious in Settings."
        : "No Invidious instance reachable. Check your instance in Settings.",
      lastError ? lastError.base : ""
    );
    allDown.cause = lastError;
    throw allDown;
  }

  function friendlyMessage(err) {
    if (!err) return "Something went wrong.";
    if (err instanceof KaiTubeApiError) {
      switch (err.name) {
        case "AuthBlocked":
          return "This server is currently blocked by YouTube. Trying another server.";
        case "RateLimited":
          return "This server is rate-limited. Trying another server.";
        case "InstanceDown":
          return "This server could not be reached. Trying another server.";
        case "AllDown":
        case "NoInstances":
          return err.message;
        case "NotFound":
          return "This item could not be found.";
        default:
          return err.message;
      }
    }
    return "Network error. Check your connection.";
  }

  const KaiTubeApi = {
    SEARCH_PAGE_SIZE,
    SEARCH_MAX_PAGES,

    formatCount,
    formatDuration,
    ageText,
    pickThumb,
    absolutizeUrl,
    friendlyMessage,

    async search(query, page, region, type, signal) {
      const q = String(query || "").trim();
      if (!q) {
        return { items: [], hasMore: false };
      }
      const safePage = Math.max(1, Number(page) || 1);
      const params = { q, page: safePage, region: region || "US" };
      if (type && type !== "all") params.type = type;
      const { json, base } = await request("/api/v1/search", params, signal);
      const result = normalizeSearchResults(json, base);
      result.hasMore = result.hasMore && safePage < SEARCH_MAX_PAGES;
      return result;
    },

    async getVideo(videoId, region, signal) {
      const { json, base } = await request(
        `/api/v1/videos/${encodeURIComponent(videoId)}`,
        { region: region || "US" },
        signal
      );
      return normalizeVideoDetails(json, base);
    },

    async getChannelInfo(ucid, signal) {
      const id = String(ucid || "").trim();
      if (!id) return { authorId: "", author: "", thumb: "", subCountText: "" };
      const { json, base } = await request(
        `/api/v1/channels/${encodeURIComponent(id)}`,
        null,
        signal
      );
      const obj = json && typeof json === "object" ? json : {};
      return {
        authorId: String(obj.authorId || id),
        author: String(obj.author || ""),
        thumb: absolutizeUrl(pickThumb(obj.authorThumbnails, "medium"), base),
        subCountText: String(obj.subCountText || "")
      };
    },

    async getChannelLatest(ucid, channelName, signal) {
      let result = null;
      let lastError = null;
      try {
        result = await request(
          `/api/v1/channels/${encodeURIComponent(ucid)}/latest`,
          null,
          signal
        );
      } catch (err) {
        lastError = err;
        if (err && err.name === "Aborted") throw err;
      }

      if (!result) {
        try {
          const channelResult = await request(
            `/api/v1/channels/${encodeURIComponent(ucid)}`,
            null,
            signal
          );
          const items = normalizeChannelLatest(
            channelResult.json && channelResult.json.latestVideos
              ? channelResult.json.latestVideos
              : [],
            channelResult.base,
            channelName
          );
          if (items.length > 0) return items;
          lastError = new KaiTubeApiError(
            "NotFound",
            "No videos found for this channel.",
            ""
          );
        } catch (err) {
          lastError = err;
          if (err && err.name === "Aborted") throw err;
        }
      }

      if (result) {
        const items = normalizeChannelLatest(result.json, result.base, channelName);
        if (items.length > 0) return items;
        lastError = new KaiTubeApiError(
          "NotFound",
          "No videos found for this channel.",
          ""
        );
      }

      throw lastError || new KaiTubeApiError("NotFound", "No videos found.", "");
    },

    async getComments(videoId, options, signal) {
      const id = String(videoId || "").trim();
      const opts = options || {};
      if (!id) {
        return { commentCount: 0, comments: [], continuation: "", base: "" };
      }
      const params = { sort_by: opts.sort === "new" ? "new" : "top" };
      if (opts.continuation) params.continuation = String(opts.continuation);
      const pinned = String(opts.base || "").trim();
      const { json, base } = await request(
        `/api/v1/comments/${encodeURIComponent(id)}`,
        params,
        signal,
        pinned ? { base: pinned } : null
      );
      const result = normalizeComments(json);
      result.base = base;
      return result;
    }
  };

  global.KaiTubeApi = KaiTubeApi;
  global.KaiTubeApiError = KaiTubeApiError;
})(window);
