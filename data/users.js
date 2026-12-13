import {
  validateString,
  inputError,
  validateHexColor,
  validateObject,
  formatMDY,
  checkBetweenRange,
} from "../utils/helpers.js";

import { users } from "../config/mongoCollections.js";
import bcrypt from "bcrypt";
import validator from "validator";

const getUserByUsername = async (username) => {
  const usersCollection = await users();
  let user = await usersCollection.findOne({ username });
  if (user) return user;
};

export const createUser = async (username, password, displayPreferences) => {
  validateString(username, "username");
  validateString(password, "password");

  username = username.trim().toLowerCase();

  if (!/^[a-zA-Z0-9_]+$/.test(username))
    throw inputError("Invalid symbols in username");

  // ADJUST LENGTH REQUIREMENTS AS NEEDED
  checkBetweenRange(username.length, "username", 3, 50);
  checkBetweenRange(password.length, "password", 6, 100);

  validateObject(displayPreferences, "displayPreferences");
  if (
    Object.keys(displayPreferences).length !== 2 ||
    !Object.keys(displayPreferences).includes("backgroundColor") ||
    !Object.keys(displayPreferences).includes("textColor")
  )
    throw inputError(
      `displayPreferences can only contain backgroundColor and textColor as its properties`,
    );
  // color validation
  validateHexColor(displayPreferences["backgroundColor"], "backgroundColor");
  validateHexColor(displayPreferences["textColor"], "textColor");
  if (
    displayPreferences["backgroundColor"].toLowerCase() ===
    displayPreferences["textColor"].toLowerCase()
  )
    throw inputError(
      `backgroundColor and textColor cannot be the same hex value`,
    );

  const usersCollection = await users();

  const taken = await usersCollection.findOne({ username });
  if (taken) throw inputError("Username already exists");

  const hashedPassword = await bcrypt.hash(password, 10);

  const insertInfo = await usersCollection.insertOne({
    username,
    hashedPassword,
    displayPreferences,
    createdOn: new Date(),
    followers: [],
    following: [],
    createdJourneys: [],
    likedJourneys: [],
  });

  if (!insertInfo.acknowledged) throw new Error("Could not create user");

  return { userCreated: true };
};

export const authenticateUser = async (username, password) => {
  // username -- QUERY AS LOWERCASE
  validateString(username, "username");
  username = username.trim().toLowerCase();

  // password
  validateString(password, "password");

  // authentication
  let user = await getUserByUsername(username);
  if (user) {
    // decrypt password with bcrypt
    const passwordsSame = await bcrypt.compare(password, user.hashedPassword);
    if (passwordsSame) {
      // return user's information without password
      return {
        _id: user._id.toString(),
        username: user.username,
        createdOn: user.createdOn,
        displayPreferences: user.displayPreferences,
      };
    } else throw inputError("Either the username or password is invalid");
  } else throw inputError("Either the username or password is invalid");
};
