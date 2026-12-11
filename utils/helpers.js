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
 */
export const inputError = (message) =>
    Object.assign(new Error(message), { isInputError: true });




/**
 * Validates an ObjectId string.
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
    if (!string.match(/^[A-Za-z0-9\_]+$/)) throw inputError(`${varName} must only contain letters and digits.`);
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

/**
 * 
 * @param {string} color hex color to be validated
 * @param {string} varName name of variable being validated
 * @throws inputError if error
 */
export const validateHexColor = (color, varName) => {
    validateString(color, varName);
    if (!color.match(/^#[A-Fa-f0-9]{6}$/)) throw inputError(`${varName} is an invalid hexadecimal color`);
};

/**
 * 
 * @param {Object} obj object to be validated
 * @param {string} varName name of variable being validated
 * @throws inputError if error
 */
export const validateObject = (obj, varName) => {
    if (!(obj instanceof Object && Object.getPrototypeOf(obj) === Object.prototype))
        throw inputError(`${varName} is not a valid object`);
};

/**
 * 
 * @param {Date} date date to be validated 
 * @returns {String} date in MM/DD/YYYY format
 * @throws inputError if error
 */
export const formatMDY = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth()+1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${month}/${day}/${year}`;
};

/**
 * Formats a Date object into a timestamp string.
 * @param {Date} date - The date to be formatted.
 * @returns {string} Timestamp in YYYY-MM-DD HH:mm:ss format.
 * @throws {Error} If the date is invalid.
 */
export const formatTimestamp = (date) => {
    if (!(date instanceof Date) || isNaN(date)) throw inputError("Invalid date");
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

/**
 * Validates an array of coordinates.
 * @param {number[]} coordinates - The coordinates to be validated.
 * @returns {number[]} The validated coordinates.
 * @throws {Error} If coordinates are invalid.
 */
export const validateCoordinates = (coordinates) => {
    if (!Array.isArray(coordinates) || coordinates.length !== 2) throw inputError("Coordinates must be an array of two numbers");
    const [lat, lon] = coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw inputError("Coordinates must be finite numbers");
    if (typeof lat !== "number" || lat < -90 || lat > 90) throw inputError("Latitude must be a number between -90 and 90");
    if (typeof lon !== "number" || lon < -180 || lon > 180) throw inputError("Longitude must be a number between -180 and 180");
    return coordinates;
};

export default {
    matchLettersDigits,
    checkBetweenRange,
    validateHexColor,
    validateObject,
    formatMDY,
    formatTimestamp,
    validateCoordinates,
    validateString,
    validateObjectId
};
