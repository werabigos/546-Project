(() => {
  const createForm = document.getElementById("createJourney");
  const startInput = document.getElementById("start");
  const destinationInput = document.getElementById("destination");
  const descriptionInput = document.getElementById("description");
  const hashtagsInput = document.getElementById("hashtags");

  if (!createForm) return;

  //create an inline error container above the form
  let errorBox = document.getElementById("error");
  if (!errorBox) {
    errorBox = document.createElement("div");
    errorBox.id = "error";
    errorBox.className = "error-message";
    errorBox.hidden = true;
    createForm.parentNode.insertBefore(errorBox, createForm);
  }

  //a live hashtag preview element right after the hashtags input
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

  createForm.addEventListener("submit", (event) => {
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
      createForm.submit();
    } catch (e) {
      event.preventDefault();
      showError(e.message);
    }
  });
})();