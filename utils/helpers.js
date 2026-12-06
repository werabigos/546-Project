import { ObjectId } from "mongodb";

/**
 * Validates a string input.
 * @param {string} str - The string to validate.
 * @returns {boolean} - True if the string is valid, false otherwise.
 */
export const validateString = (str) => {
    return typeof str === "string" && str.trim().length > 0;
};

/**
 * Creates an input error with a custom message.
 */
export const inputError = (message) =>
    Object.assign(new Error(message), { isInputError: true });




/**
 * Validates an ObjectId string.
 */
export const validateObjectId = (id, varName = "userId") => {
    if (!validateString(id)) {
        throw inputError(`${varName} must be a non-empty string`);
    }

    const trimmed = id.trim();

    if (!ObjectId.isValid(trimmed)) {
        throw inputError(`${varName} is not a valid ObjectId`);
    }

    return trimmed;
};


export default {
    validateString,
    inputError,
    validateObjectId
};
