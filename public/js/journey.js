const likeButton = document.getElementById("likeButton");
const likesCountElement = document.getElementById("likesCount");
if (likeButton) {
    likeButton.addEventListener("click", async () => {
        const journeyId = likeButton.dataset.journeyId;
        const liked = likeButton.dataset.liked === "true";

        try {
            const response = await fetch(`/journeys/${journeyId}/like`, {
                method: liked ? "DELETE" : "POST"
            });

            if (!response.ok) {
                throw new Error(`Failed to ${liked ? "unlike" : "like"} journey`);
            }
            if (response.redirected){
                window.location.href = response.url;
                return;
            }

            const result = await response.json();
            likeButton.dataset.liked = (!liked).toString();
            likeButton.textContent = liked ? "Like" : "Unlike";
            document.getElementById("likesCount").textContent = result.likesCount;
        } catch (e) {
            alert(e.message);
        }
    });
}