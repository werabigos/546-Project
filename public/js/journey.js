const likeButton = document.getElementById("likeButton");
const likesCountElement = document.getElementById("likesCount");
const deleteJourneyButton = document.getElementById("deleteJourney");

// give each image upload its own field
document.querySelectorAll('input[type="file"][name="photos"]').forEach((input) => {
    const rows = document.createElement("div");
    input.after(rows);
    input.addEventListener("change", () => {
        rows.replaceChildren(...[...input.files].map((file) => {
            const label = document.createElement("label");
            label.textContent = `${file.name}: `;
            const date = document.createElement("input");
            date.type = "datetime-local";
            date.name = "photoTimes";
            const caption = document.createElement("input");
            caption.name = "photoCaptions";
            caption.placeholder = "Caption";
            label.append(date, caption);
            return label;
        }));
    });
});

if (deleteJourneyButton) {
    deleteJourneyButton.addEventListener("click", async () => {
        const journeyId = deleteJourneyButton.dataset.journeyId;
        if (!confirm("Are you sure you want to delete this journey?")) return;
        try {
            const response = await fetch(`/journeys/${journeyId}`, {
                method: "DELETE"
            });
            if (!response.ok) {
                throw new Error("Failed to delete journey");
            }
            if (response.redirected) {
                window.location.href = response.url;
                return;
            }
            const result = await response.json();
            if (result.userId === result.userId && result.deleted) {
                window.location.href = "/profile";
                return;
            }
        } catch (e) {
            alert(e.message);
        }
    });
}
if (likeButton) {
    likeButton.addEventListener("click", async () => {
        const journeyId = likeButton.dataset.journeyId;
        const liked = likeButton.dataset.liked === "true";

        try {
            const response = await fetch(`/journeys/${journeyId}/like`, {
                method: liked ? "DELETE" : "POST"
            });

            if (!response.ok) {
                throw new Error(`Failed to ${liked ? "remove like" : "like"} journey`);
            }
            if (response.redirected){
                window.location.href = response.url;
                return;
            }

            const result = await response.json();
            likeButton.dataset.liked = (!liked).toString();
            likeButton.querySelector("[data-like-label]").textContent =
                liked ? "Like" : "Remove like";
            likeButton.querySelector("svg").setAttribute(
                "fill",
                liked ? "none" : "currentColor"
            );
            document.getElementById("likesCount").textContent = result.likesCount;
        } catch (e) {
            alert(e.message);
        }
    });
}

const escapeHtml = (str) => {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

const commentForm = document.getElementById("commentForm");
const commentInput = document.getElementById("commentInput");
const commentError = document.getElementById("commentError");
const commentsList = document.getElementById("commentsList");
const noCommentsMsg = document.getElementById("noCommentsMsg");
const mapPointForm = document.getElementById("mapPointForm");
const mapPointError = document.getElementById("mapPointError");
const mapPointFields = document.getElementById("mapPointFields");

if (mapPointForm && mapPointError && mapPointFields) {
    const addMapPointBtn = document.getElementById("addMapPoint");
    const manualMapPointBtn = document.getElementById("manualMapPointButton");

    addMapPointBtn?.addEventListener("click", () => {
        mapPointForm.hidden = !mapPointForm.hidden;
        addMapPointBtn.setAttribute("aria-expanded", String(!mapPointForm.hidden));
    });

    manualMapPointBtn?.addEventListener("click", () => {
        mapPointFields.hidden = !mapPointFields.hidden;
        manualMapPointBtn.setAttribute("aria-expanded", String(!mapPointFields.hidden));
    });

    mapPointForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        mapPointError.textContent = "";

    try {
      const res = await fetch(`/journeys/${mapPointForm.dataset.journeyId}/mapPoints`, {
        method: "POST",
        body: new FormData(mapPointForm)
      });
      if (res.ok) return location.reload();
      const result = await res.json();
      mapPointError.textContent = result.error || "Failed to add map point";
      if (result.needsManual) {
        mapPointFields.hidden = false;
        manualMapPointBtn?.setAttribute("aria-expanded", "true");
      }
    } catch (e) {
      mapPointError.textContent = e.message || "Failed to add map point";
    }
  });
}

if (commentForm && commentInput && commentsList) {
    commentForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const journeyId = commentForm.dataset.journeyId;
        const commentText = commentInput.value.trim();

        if (commentError) {
            commentError.textContent = "";
            commentError.hidden = true;
        }

        if (!commentText) {
            if (commentError) {
                commentError.textContent = "Comment cannot be empty.";
                commentError.hidden = false;
            }
            return;
        }

        const submitButton = commentForm.querySelector('button[type="submit"]');
        if (submitButton) submitButton.disabled = true;

        try {
            const response = await fetch(`/journeys/${encodeURIComponent(journeyId)}/comments`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                    "X-Requested-With": "XMLHttpRequest"
                },
                body: JSON.stringify({ comment: commentText })
            });

            if (response.redirected) {
                window.location.href = response.url;
                return;
            }

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || "Failed to add comment");
            }

            const createdDate = data.createdOn ? new Date(data.createdOn).toLocaleString() : "";
            const html = `
                <li class="comment-item" data-comment-id="${escapeHtml(data._id)}">
                    <p><strong>${escapeHtml(data.username)}</strong>${createdDate ? ` - ${escapeHtml(createdDate)}` : ""}</p>
                    <p>${escapeHtml(data.comment)}</p>
                </li>
            `;

            commentsList.insertAdjacentHTML("afterbegin", html);
            if (noCommentsMsg) noCommentsMsg.hidden = true;
            commentInput.value = "";
        } catch (e) {
            if (commentError) {
                commentError.textContent = e.message || "Error adding comment";
                commentError.hidden = false;
            }
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });
}