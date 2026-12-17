(() => {
  const createForm = document.getElementById("createJourney");
  const startInput = document.getElementById("start");
  const destinationInput = document.getElementById("destination");
  const descriptionInput = document.getElementById("description");
  const hashtagsInput = document.getElementById("hashtags");
  const tagFriendsSection = document.getElementById("tagFriendsSection");
  const tagFriendsList = document.getElementById("tagFriendsList");

  if (!createForm) return;

  let errorBox = document.getElementById("error");
  if (!errorBox) {
    errorBox = document.createElement("div");
    errorBox.id = "error";
    errorBox.className = "error-message";
    errorBox.hidden = true;
    errorBox.setAttribute("role", "alert");
    createForm.parentNode.insertBefore(errorBox, createForm);
  }

  let hashtagPreview = document.getElementById("hashtagPreview");
  if (!hashtagPreview && hashtagsInput) {
    hashtagPreview = document.createElement("div");
    hashtagPreview.id = "hashtagPreview";
    hashtagPreview.className = "hashtag-preview";
    hashtagsInput.insertAdjacentElement("afterend", hashtagPreview);
  }

  const showError = (message) => {
    errorBox.textContent = message;
    errorBox.hidden = false;
  };

  const clearError = () => {
    errorBox.textContent = "";
    errorBox.hidden = true;
  };

  const validateNonEmptyString = (val, fieldLabel) => {
    if (typeof val !== "string" || val.trim().length === 0) {
      throw new Error(`${fieldLabel} must be a non-empty string`);
    }
    return val.trim();
  };

  const parseHashtags = (rawTags) => {
    if (rawTags === undefined || rawTags === null) return [];
    if (typeof rawTags !== "string") {
      throw new Error("Hashtags must be comma-separated text");
    }

    const tags = rawTags
      .split(",")
      .map((tag) => tag.trim().replace(/^#+/, ""))
      .filter((tag) => tag.length > 0);

    for (const tag of tags) {
      if (tag.length > 30) {
        throw new Error(`Hashtag "${tag}" cannot exceed 30 characters`);
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(tag)) {
        throw new Error(
          `Hashtag "${tag}" can only contain letters, numbers, underscores, or hyphens`
        );
      }
    }

    return tags;
  };

  const loadFollowingFriends = async () => {
    if (!tagFriendsSection || !tagFriendsList) return;
    try {
      const res = await fetch("/follows/me/following", {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      const data = await res.json();
      const friends = Array.isArray(data.following) ? data.following : [];
      if (friends.length === 0) return;

      tagFriendsList.innerHTML = "";
      for (const friend of friends) {
        const label = document.createElement("label");
        label.style.display = "inline-flex";
        label.style.alignItems = "center";
        label.style.gap = "0.35rem";
        label.style.marginRight = "0.85rem";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "taggedFriends";
        checkbox.value = friend._id;

        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(`@${friend.username}`));
        tagFriendsList.appendChild(label);
      }
      tagFriendsSection.hidden = false;
    } catch {
    }
  };

  loadFollowingFriends();

  if (hashtagsInput && hashtagPreview) {
    hashtagsInput.addEventListener("input", () => {
      try {
        const tags = parseHashtags(hashtagsInput.value);
        hashtagPreview.textContent =
          tags.length > 0
            ? `Parsed tags: ${tags.map((t) => `#${t}`).join(" ")}`
            : "";
      } catch {
        hashtagPreview.textContent = "";
      }
    });
  }

  createForm.addEventListener("submit", async (event) => {
    clearError();

    try {
      const cleanStart = validateNonEmptyString(startInput?.value, "Start");
      const cleanDestination = validateNonEmptyString(
        destinationInput?.value,
        "Destination"
      );
      const cleanDescription = validateNonEmptyString(
        descriptionInput?.value,
        "Description"
      );

      if (cleanStart.length > 100) {
        throw new Error("Start cannot exceed 100 characters");
      }
      if (cleanDestination.length > 100) {
        throw new Error("Destination cannot exceed 100 characters");
      }
      if (cleanDescription.length > 2000) {
        throw new Error("Description cannot exceed 2000 characters");
      }

      const tags = parseHashtags(hashtagsInput?.value ?? "");

      startInput.value = cleanStart;
      destinationInput.value = cleanDestination;
      descriptionInput.value = cleanDescription;
      if (hashtagsInput) {
        hashtagsInput.value = tags.join(", ");
      }

      const selectedFriendIds = Array.from(
        createForm.querySelectorAll('input[name="taggedFriends"]:checked')
      ).map((cb) => cb.value);

      if (selectedFriendIds.length === 0) {
        createForm.submit();
        return;
      }

      event.preventDefault();

      const body = new URLSearchParams();
      body.set("start", cleanStart);
      body.set("destination", cleanDestination);
      body.set("description", cleanDescription);
      body.set("hashtags", tags.join(", "));

      const createRes = await fetch("/journeys", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });

      if (!createRes.ok) {
        throw new Error("Failed to create journey");
      }

      const match = createRes.url.match(/\/journeys\/([a-f0-9]{24})/i);
      if (match && match[1]) {
        const newJourneyId = match[1];
        await fetch(`/follows/journeys/${newJourneyId}/tags`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ friendIds: selectedFriendIds }),
        });
        window.location.href = `/journeys/${newJourneyId}`;
        return;
      }

      window.location.href = createRes.url || "/";
    } catch (e) {
      event.preventDefault();
      showError(e.message);
    }
  });
})();