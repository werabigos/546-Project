import { ObjectId } from "mongodb";
import { validateString, inputError } from "../utils/helpers.js";
import { users } from "../config/mongoCollections.js";

const validateObjectId = (id, varName = "userId") => {
  if (!validateString(id)) {
    throw inputError(`${varName} must be a non-empty string`);
  }
  const trimmed = id.trim();
  if (!ObjectId.isValid(trimmed)) {
    throw inputError(`${varName} is not a valid ObjectId`);
  }
  return trimmed;
};

// current user follow the target user
// store string objectids in the currenrUser.following and targetUser.followers

export const followUser = async (currentUserId, targetUserId) => {
  const cleanCurrentId = validateObjectId(currentUserId, "currentUserId");
  const cleanTargetId = validateObjectId(targetUserId, "targetUserId");

  if (cleanCurrentId === cleanTargetId) {
    throw inputError("Users cannot follow themselves");
  }

  const usersCollection = await users();

  const currentUser = await usersCollection.findOne({
    _id: new ObjectId(cleanCurrentId),
  });
  if (!currentUser) {
    throw inputError("Current user not found");
  }

  const targetUser = await usersCollection.findOne({
    _id: new ObjectId(cleanTargetId),
  });
  if (!targetUser) {
    throw inputError("Target user not found");
  }

  if (
    Array.isArray(currentUser.following) &&
    currentUser.following.includes(cleanTargetId)
  ) {
    throw inputError("You are already following this user");
  }

  const currentUpdate = await usersCollection.updateOne(
    { _id: new ObjectId(cleanCurrentId) },
    { $addToSet: { following: cleanTargetId } }
  );

  const targetUpdate = await usersCollection.updateOne(
    { _id: new ObjectId(cleanTargetId) },
    { $addToSet: { followers: cleanCurrentId } }
  );

  if (!currentUpdate.acknowledged || !targetUpdate.acknowledged) {
    throw new Error("Could not complete follow operation");
  }

  return {
    following: true,
    currentUserId: cleanCurrentId,
    targetUserId: cleanTargetId,
  };
};

//curent user unfollow the target user

export const unfollowUser = async (currentUserId, targetUserId) => {
  const cleanCurrentId = validateObjectId(currentUserId, "currentUserId");
  const cleanTargetId = validateObjectId(targetUserId, "targetUserId");

  if (cleanCurrentId === cleanTargetId) {
    throw inputError("Users cannot unfollow themselves");
  }

  const usersCollection = await users();

  const currentUser = await usersCollection.findOne({
    _id: new ObjectId(cleanCurrentId),
  });
  if (!currentUser) {
    throw inputError("Current user not found");
  }

  const targetUser = await usersCollection.findOne({
    _id: new ObjectId(cleanTargetId),
  });
  if (!targetUser) {
    throw inputError("Target user not found");
  }

  if (
    !Array.isArray(currentUser.following) ||
    !currentUser.following.includes(cleanTargetId)
  ) {
    throw inputError("You are not currently following this user");
  }

  const currentUpdate = await usersCollection.updateOne(
    { _id: new ObjectId(cleanCurrentId) },
    { $pull: { following: cleanTargetId } }
  );

  const targetUpdate = await usersCollection.updateOne(
    { _id: new ObjectId(cleanTargetId) },
    { $pull: { followers: cleanCurrentId } }
  );

  if (!currentUpdate.acknowledged || !targetUpdate.acknowledged) {
    throw new Error("Could not complete unfollow operation");
  }

  return {
    following: false,
    currentUserId: cleanCurrentId,
    targetUserId: cleanTargetId,
  };
};

// return basic user info (_id as string, username) for all users following userId.
 
export const getFollowers = async (userId) => {
  const cleanUserId = validateObjectId(userId, "userId");
  const usersCollection = await users();

  const user = await usersCollection.findOne({
    _id: new ObjectId(cleanUserId),
  });
  if (!user) {
    throw inputError("User not found");
  }

  const followerObjectIds = (Array.isArray(user.followers) ? user.followers : [])
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  if (followerObjectIds.length === 0) return [];

  const docs = await usersCollection
    .find({ _id: { $in: followerObjectIds } })
    .project({ _id: 1, username: 1 })
    .toArray();

  return docs.map((u) => ({
    _id: u._id.toString(),
    username: u.username,
  }));
};

// return basic user info (_id as string, username) for all users that userId is following
 
export const getFollowing = async (userId) => {
  const cleanUserId = validateObjectId(userId, "userId");
  const usersCollection = await users();

  const user = await usersCollection.findOne({
    _id: new ObjectId(cleanUserId),
  });
  if (!user) {
    throw inputError("User not found");
  }

  const followingObjectIds = (Array.isArray(user.following) ? user.following : [])
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  if (followingObjectIds.length === 0) return [];

  const docs = await usersCollection
    .find({ _id: { $in: followingObjectIds } })
    .project({ _id: 1, username: 1 })
    .toArray();

  return docs.map((u) => ({
    _id: u._id.toString(),
    username: u.username,
  }));
};

// check whether currentUserId is following targetUserId
export const isFollowing = async (currentUserId, targetUserId) => {
  const cleanCurrentId = validateObjectId(currentUserId, "currentUserId");
  const cleanTargetId = validateObjectId(targetUserId, "targetUserId");

  const usersCollection = await users();
  const currentUser = await usersCollection.findOne({
    _id: new ObjectId(cleanCurrentId),
  });
  if (!currentUser) {
    throw inputError("Current user not found");
  }

  return (
    Array.isArray(currentUser.following) &&
    currentUser.following.includes(cleanTargetId)
  );
};