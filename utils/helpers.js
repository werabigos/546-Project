import { ObjectId } from "mongodb";

/**
 * Validates a string input. Generally, do not use this to validate passwords 
 * @param {string} string - The string to validate.
 * @param {string} varName - the variable name of the thing being validated
 * @param {boolean} canBeEmpty - whether the string can be empty
 * @throws {Error} an inputError if something went wrong.
 */
export const validateString = (string, varName, canBeEmpty=false) => {
  if (string === null || typeof string === "undefined") 
        throw inputError(`'${varName}' cannot be null or undefined`);
    if (typeof string != "string") throw inputError(`${varName} must be of type string!`);
    if (!canBeEmpty) {
        if (string.trim() === "") throw inputError(`'${varName}' cannot be empty after trimming`);
    }
};

/**
 * Creates an input error with a custom message.
 * @param {string} message - The error message.
 * @returns {Error} - An error object with an additional `isInputError` property set to true.
 */
export const inputError = (message) =>
  Object.assign(new Error(message), { isInputError: true });


/**
 * Validates an ObjectId string.
 * @param {ObjectId} id - The ObjectId to validate.
 * @param {string} varName - The name of the variable for error messages.
 * @returns {string} - The validated ObjectId string.
 */
export const validateObjectId = (id, varName = "userId") => {
  validateString(id, varName);
  const trimmed = id.trim();
  if (!ObjectId.isValid(trimmed)) {
    throw inputError(`${varName} is not a valid ObjectId`);
  }
  return trimmed;
};

/**
 * 
 * @param {string} string string to validate
 * @param {string} varName name of the variable to be displayed in error messages
 */
export const matchLettersDigits = (string, varName) => {
    if (!string.match(/^[A-Za-z0-9]+$/)) throw inputError(`${varName} must only contain letters and digits.`);
};

/**
 * 
 * @param {*} num  the number to check
 * @param {string} varName name of the variable to be displayed in error messages
 * @param {int} lower lower boundary, inclusive
 * @param {int} upper upper boundary, inclusive
 */
export const checkBetweenRange = (num, varName, lower, upper) => {
    if (num < lower || num > upper) throw inputError(`${varName} must be between ${lower} and ${upper} units long`);
};
