import { validateString, inputError } from "../utils/helpers.js";
import { users } from "../config/mongoCollections.js";
import bcrypt from "bcrypt";
import validator from "validator";

export const createUser = async (username, email, password) => {
  if (!validateString(username)) throw inputError("Username must be a string");
  if (!validateString(email)) throw inputError("Email must be a string");
  if (!validateString(password)) throw inputError("Password must be a string");

  if (!/^[a-zA-Z0-9_]+$/.test(username)) throw inputError("Invalid symbols in username");
  if (!validator.isEmail(email)) throw inputError("Invalid email format");

  username = username.trim();
  email = email.trim();

  // ADJUST LENGTH REQUIREMENTS AS NEEDED
  if (username.length < 3 || username.length > 50)
    throw inputError("Username length must be between 3 and 50 characters");
  if (email.length < 5 || email.length > 100)
    throw inputError(
      "Email length must be between 5 and 100 characters: " + email.length,
    );
  if (password.length < 6 || password.length > 100)
    throw inputError(
      "Password length must be between 6 and 100 characters: " +
        password.length,
    );

  const usersCollection = await users();

  const taken = await usersCollection.findOne({
    $or: [{ username }, { email }],
  });
  if (taken) {
    throw inputError(
      taken.username === username
        ? "Username already exists"
        : "Email already in use",
    );
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const insertInfo = await usersCollection.insertOne({
    username,
    email,
    hashedPassword,
    createdOn: new Date(),
    followers: [],
    following: [],
    createdJourneys: [],
    likedJourneys: [],
  });

  if (!insertInfo.acknowledged) throw new Error("Could not create user");

  return { userCreated: true };
};
