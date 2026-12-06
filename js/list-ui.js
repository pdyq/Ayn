(function (global) {
  "use strict";

  const THUMB_W = 84;
  const THUMB_H = 47;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function buildVideoRow(item, options) {
    const opts = options || {};
    const row = el("div", "kai-list-row kt-video-row");
    row.setAttribute("role", "button");
    row.dataset.videoId = item.videoId;

    const thumbWrap = el("div", "kt-thumb-wrap");
    if (item.thumb) {
      const img = el("img", "kt-thumb");
      img.alt = "";
      img.src = item.thumb;
      img.style.width = `${THUMB_W}px`;
      img.style.height = `${THUMB_H}px`;
      thumbWrap.appendChild(img);
    } else {
      const placeholder = el("div", "kt-thumb kt-thumb-placeholder");
      placeholder.style.width = `${THUMB_W}px`;
      placeholder.style.height = `${THUMB_H}px`;
      thumbWrap.appendChild(placeholder);
    }
    if (item.lengthSeconds > 0) {
      thumbWrap.appendChild(
        el("span", "kt-duration", global.AynApi.formatDuration(item.lengthSeconds))
      );
    } else if (item.liveNow) {
      thumbWrap.appendChild(el("span", "kt-duration kt-live", "LIVE"));
    }
    row.appendChild(thumbWrap);

    const text = el("div", "kai-list-row-text");
    text.appendChild(el("div", "kt-row-title", item.title));

    const metaParts = [];
    if (opts.hideChannel !== true && item.author) {
      metaParts.push(item.author);
    }
    if (item.viewCount > 0) {
      metaParts.push(
        `${global.AynApi.formatCount(item.viewCount)} views`
      );
    }
    if (item.publishedText) {
      metaParts.push(item.publishedText);
    }
    text.appendChild(el("div", "kt-row-meta", metaParts.join(" \u2022 ")));
    row.appendChild(text);

    if (opts.badgeText) {
      row.appendChild(el("span", "kt-row-badge", opts.badgeText));
    }

    return row;
  }

  function buildChannelRow(item) {
    const row = el("div", "kai-list-row kt-channel-row");
    row.setAttribute("role", "button");
    row.dataset.channelId = item.channelId;

    if (item.thumb) {
      const img = el("img", "kt-channel-avatar");
      img.alt = "";
      img.src = item.thumb;
      row.appendChild(img);
    } else {
      row.appendChild(el("div", "kt-channel-avatar kt-thumb-placeholder"));
    }

    const text = el("div", "kai-list-row-text");
    text.appendChild(el("div", "kt-row-title", item.name));
    const metaParts = [];
    if (item.subs) metaParts.push(`${item.subs} subscribers`);
    if (item.description) metaParts.push(item.description);
    text.appendChild(el("div", "kt-row-meta", metaParts.join(" \u2022 ")));
    row.appendChild(text);

    return row;
  }

  function buildMessageRow(text) {
    return el("div", "kai-empty-message", text);
  }

  function buildCommentRow(comment, options) {
    const opts = options || {};
    const row = el("div", "kai-list-row kt-comment-row");
    row.setAttribute("role", "button");
    if (comment.commentId) row.dataset.commentId = comment.commentId;

    const head = el("div", "kt-comment-head");
    head.appendChild(el("span", "kt-comment-author", comment.author || "Comment"));
    if (comment.isPinned) {
      head.appendChild(el("span", "kt-comment-tag", "Pinned"));
    } else if (comment.isOwner) {
      head.appendChild(el("span", "kt-comment-tag", "Creator"));
    }
    row.appendChild(head);

    const metaParts = [];
    if (comment.publishedText) metaParts.push(comment.publishedText);
    if (comment.likeCount > 0) {
      metaParts.push(
        `${global.AynApi.formatCount(comment.likeCount)} likes`
      );
    }
    if (metaParts.length > 0) {
      row.appendChild(el("div", "kt-comment-meta", metaParts.join(" \u2022 ")));
    }

    row.appendChild(el("div", "kt-comment-text", comment.content || ""));
    if (opts.expanded) row.classList.add("is-expanded");
    return row;
  }

  function buildMoreRow(label) {
    const row = el("div", "kai-list-row kt-more-row");
    row.setAttribute("role", "button");
    row.appendChild(el("div", "kai-list-row-primary", label || "More results"));
    row.appendChild(el("span", "kai-row-chevron", "\u203a"));
    return row;
  }

  function buildTextRow(label) {
    const row = el("div", "kai-list-row kt-text-row");
    row.setAttribute("role", "button");
    const text = el("div", "kai-list-row-text");
    text.appendChild(el("div", "kai-list-row-primary", label));
    row.appendChild(text);
    return row;
  }

  function buildInfoRow(primaryText, secondaryText) {
    const row = el("div", "kai-list-row kt-text-row");
    row.setAttribute("role", "button");
    const text = el("div", "kai-list-row-text");
    text.appendChild(el("div", "kai-list-row-primary", primaryText));
    if (secondaryText) {
      text.appendChild(el("div", "kai-list-row-secondary", secondaryText));
    }
    row.appendChild(text);
    return row;
  }

  function clearList(listEl) {
    if (listEl) listEl.innerHTML = "";
  }

  function applyFocus(listEl, index) {
    if (!listEl) return;
    const rows = listEl.querySelectorAll(".kai-list-row");
    rows.forEach((row, rowIndex) => {
      row.classList.toggle("is-focused", rowIndex === index);
    });
    const focused = listEl.querySelector(".kai-list-row.is-focused");
    if (focused && typeof focused.scrollIntoView === "function") {
      focused.scrollIntoView({ block: "nearest" });
    }
  }

  function rowCount(listEl) {
    return listEl ? listEl.querySelectorAll(".kai-list-row").length : 0;
  }

  function jumpIndexForDigit(digit, totalRows) {
    if (totalRows <= 0) return 0;
    const d = Math.max(0, Math.min(9, Number(digit) || 0));
    return Math.min(totalRows - 1, Math.round((d / 9) * (totalRows - 1)));
  }

  global.AynListUi = {
    buildVideoRow,
    buildChannelRow,
    buildMessageRow,
    buildCommentRow,
    buildMoreRow,
    buildTextRow,
    buildInfoRow,
    clearList,
    applyFocus,
    rowCount,
    jumpIndexForDigit
  };
})(window);
