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
 * @param {string} message - The error message.
 * @returns {Error} - An error object with an additional `isInputError` property set to true.
 */
export const inputError = (message) =>
  Object.assign(new Error(message), { isInputError: true });