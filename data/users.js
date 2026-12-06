import {
  validateString,
  inputError,
  matchLettersDigits,
  checkBetweenRange
} from "../utils/helpers.js";
import { users } from "../config/mongoCollections.js";
import bcrypt from "bcrypt";
import validator from "validator";

const getUserByUsername = async (username) => {
  const usersCollection = await users();
  let user = await usersCollection.findOne({username});
  if (user) return user;
};

export const createUser = async (username, email, password) => {
  validateString(username, 'username');
  validateString(email, 'email');
  validateString(password, 'password');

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

export const authenticateUser = async (username, password) => {
  // username -- QUERY AS LOWERCASE
  checkString(username, 'username');
  username = username.trim().toLowerCase();
  matchLettersDigits(username, 'username');
  checkBetweenRange(username.length, 'username', 5, 15);

  // password
  if (!password || typeof password !== 'string' || password === '') throw `password must be a nonempty string`;

  // authentication
  let user = await getUserByUsername(username);
  let lastLogin;
  if (user) {
    // decrypt password with bcrypt
    const passwordsSame = await bcrypt.compare(password, user.hashedPassword);
    if (passwordsSame) {
      // set lastLogin to current date and time
      const now = new Date();
      const mdy = helpers.formatMDY(now);
      const hm = helpers.formatHM(now);
      lastLogin = `${mdy} ${hm}`;

      // update lastLogin in the database
      const usersCollection = await users();
      const updatedUser = {
        lastLogin: lastLogin
      }; 
      const updatedInfo = await usersCollection.findOneAndUpdate(
        {_id: user._id},
        {$set: updatedUser},
        {returnDocument: 'after'}
      );
      if (!updatedInfo) throw new Error(`could not update user successfully`);

      // return user's information without password
      return {
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        favoriteEventType: user.favoriteEventType,
        displayPreferences: user.displayPreferences,
        accountRole: user.accountRole,
        registeredDate: user.registeredDate,
        lastLogin: lastLogin
      };
    } else throw 'Either the username or password is invalid';
  } 
  throw 'Either the username or password is invalid';
};

