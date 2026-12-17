(() => {
  const feedContainer = document.getElementById("feedContainer");
  const feedStatus = document.getElementById("feedStatus");
  const loadMoreBtn = document.getElementById("loadMoreBtn");
  const tabButtons = document.querySelectorAll("[data-feed-tab]");
  const daysSelect = document.getElementById("feedDaysFilter");
  const searchForm = document.getElementById("searchForm");
  let searchParams = new URLSearchParams();

  if (!feedContainer) return;

  const isAuthenticated = feedContainer.dataset.authenticated === "true";
  let currentTab = feedContainer.dataset.feedType || "recommended";
  let currentSkip = feedContainer.querySelectorAll(".journey-card").length;
  const PAGE_LIMIT = 20;

  const escapeHtml = (str) => {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  const setStatus = (message, isError = false) => {
    if (!feedStatus) return;
    feedStatus.textContent = message;
    feedStatus.className = isError ? "feed-status error" : "feed-status";
  };

  const buildEndpoint = (tab, skip = 0) => {
    if (tab === "search") {
      const query = new URLSearchParams(searchParams);
      query.set("limit", String(PAGE_LIMIT));
      query.set("skip", String(skip));
      return `/feed/search?${query}`;
    }
    const params = new URLSearchParams({
      limit: String(PAGE_LIMIT),
      skip: String(skip),
    });
    if (tab === "recommended" && daysSelect && daysSelect.value) {
      params.set("days", daysSelect.value);
    }
    return `/feed/${encodeURIComponent(tab)}?${params.toString()}`;
  };

  const renderJourneyCard = (j) => {
    const hashtagsHtml =
      Array.isArray(j.hashtags) && j.hashtags.length > 0
        ? `<div class="journey-hashtags">${j.hashtags
            .map((tag) => `<span class="hashtag">#${escapeHtml(tag)}</span>`)
            .join(" ")}</div>`
        : "";

    const coverHtml = j.coverImage
      ? `<img class="journey-cover" src="${escapeHtml(j.coverImage)}" alt="${escapeHtml(j.destination)}">`
      : "";

    const createdDate = j.createdOn
      ? new Date(j.createdOn).toLocaleDateString()
      : "";

    return `
      <article class="journey-card" data-journey-id="${escapeHtml(j._id)}">
        ${coverHtml}
        <div class="journey-card-body">
          <h3>
            <a href="/journeys/${escapeHtml(j._id)}">
              ${escapeHtml(j.start)} &rarr; ${escapeHtml(j.destination)}
            </a>
          </h3>
          <p class="journey-meta">
            By <a href="/users/${escapeHtml(j.userId)}">${escapeHtml(j.authorUsername || "Unknown User")}</a>
            ${createdDate ? `&bull; <span>${escapeHtml(createdDate)}</span>` : ""}
          </p>
          <p class="journey-description">${escapeHtml(j.description)}</p>
          ${hashtagsHtml}
          <div class="journey-stats">
            <span>Likes: ${Number(j.likesCount) || 0}</span>
            <span>Stops: ${Number(j.mapPointsCount) || 0}</span>
            <span>Comments: ${Number(j.commentsCount) || 0}</span>
          </div>
        </div>
      </article>
    `;
  };

  const updateActiveTabUI = (activeTab) => {
    tabButtons.forEach((btn) => {
      const isActive = btn.dataset.feedTab === activeTab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    if (daysSelect) {
      daysSelect.hidden = activeTab !== "recommended";
    }
  };

  const loadFeed = async (tab, { append = false } = {}) => {
    const skip = append ? currentSkip : 0;
    setStatus("Loading journeys...");
    if (loadMoreBtn) loadMoreBtn.disabled = true;

    try {
      const response = await fetch(buildEndpoint(tab, skip), {
        headers: {
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load feed");
      }

      const journeys = Array.isArray(data.journeys) ? data.journeys : [];

      if (!append) {
        feedContainer.innerHTML = "";
        currentSkip = 0;
      }

      if (journeys.length === 0 && !append) {
        const emptyMsg =
          tab === "search"
            ? "No journeys match your search."
            : tab === "friends"
            ? "No journeys from mutual friends yet. Try Recommended or Following!"
            : tab === "following"
            ? "You aren't following anyone with journeys yet."
            : "No journeys found for this time range.";
        setStatus(emptyMsg);
      } else {
        setStatus("");
        const html = journeys.map(renderJourneyCard).join("");
        feedContainer.insertAdjacentHTML("beforeend", html);
        currentSkip += journeys.length;
      }

      if (loadMoreBtn) {
        loadMoreBtn.hidden = journeys.length < PAGE_LIMIT;
        loadMoreBtn.disabled = false;
      }
    } catch (err) {
      setStatus(err.message || "Error loading feed", true);
      if (loadMoreBtn) loadMoreBtn.disabled = false;
    }
  };

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const selectedTab = btn.dataset.feedTab;
      if (!selectedTab || selectedTab === currentTab) return;
      if (!isAuthenticated && (selectedTab === "friends" || selectedTab === "following")) {
        window.location.href = "/signin";
        return;
      }
      currentTab = selectedTab;
      feedContainer.dataset.feedType = currentTab;
      updateActiveTabUI(currentTab);
      loadFeed(currentTab, { append: false });
    });
  });

  if (daysSelect) {
    daysSelect.addEventListener("change", () => {
      if (currentTab === "recommended") {
        loadFeed("recommended", { append: false });
      }
    });
  }

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener("click", () => {
      loadFeed(currentTab, { append: true });
    });
  }

  searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    searchParams = new URLSearchParams(new FormData(searchForm));
    currentTab = "search";
    feedContainer.dataset.feedType = currentTab;
    updateActiveTabUI(currentTab);
    loadFeed(currentTab);
  });

  //the initial load if home handlebars rendered without server injected journeys
  if (currentSkip === 0) {
    loadFeed(currentTab, { append: false });
  } else {
    updateActiveTabUI(currentTab);
    if (loadMoreBtn) {
      loadMoreBtn.hidden = currentSkip < PAGE_LIMIT;
    }
  }
})();