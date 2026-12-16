const editJourneyForm = document.getElementById("editJourneyForm");
/**
 * Creates an input error with a custom message.
 */
const inputError = (message) =>
    Object.assign(new Error(message), { isInputError: true });



/**
 * Validates a string input. Generally, do not use this to validate passwords 
 * @param {string} string - The string to validate.
 * @param {string} varName - the variable name of the thing being validated
 * @param {boolean} canBeEmpty - whether the string can be empty
 * @throws {Error} an inputError if something went wrong.
 */
const validateString = (string, varName, canBeEmpty=false) => {
    if (string === null || typeof string === "undefined") 
        throw inputError(`'${varName}' cannot be null or undefined`);
    if (typeof string != "string") throw inputError(`${varName} must be of type string!`);
    if (!canBeEmpty) {
        if (string.trim() === "") throw inputError(`'${varName}' cannot be empty after trimming`);
    }
    

};

editJourneyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    let formData = new FormData(editJourneyForm);
    let start = formData.get("start");
    let destination = formData.get("destination");
    let description = formData.get("description");
    let hashtags = formData.get("hashtags") ?? "";
    let hashtagsArray;
    try{
        validateString(start, "start");
        validateString(destination, "destination");
        validateString(description, "description");
        let hashtagsArray = hashtags.split(",").map(tag => tag.trim()).filter(tag => tag !== "");
        if (!Array.isArray(hashtagsArray)) throw inputError(`'hashtags' must be an array`);
    } catch (e) {
        alert(e.message);
        return;
    }
    // If validation passes, you can proceed with form submission or further processing
    const updateData ={
        start,
        destination,
        description,
        hashtags: hashtagsArray
    }
    try {
        const response = await fetch(editJourneyForm.action, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(updateData)
        });
        if (!response.ok) {
            const contentType = response.headers.get("content-type");

            if (contentType?.includes("application/json")) {
                const result = await response.json();
                throw new Error(result.error || "Failed to update journey");
            }

            throw new Error(`Failed to update journey (${response.status})`);
        }
        
        const updatedJourney = await response.json();
        window.location.href = `/journeys/${updatedJourney._id}`;
        
    } catch (e) {
        alert(e.message);
    }

});
