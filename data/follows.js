import { ObjectId } from "mongodb";
import { inputError, validateObjectId } from "../utils/helpers.js";
import { journeys, users } from "../config/mongoCollections.js";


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

  // remove user if they are tagged
  await usersCollection.updateOne(
    {_id: new ObjectId(cleanTargetId)},
    {$pull: {taggedJourneys: {$in: currentUser.createdJourneys ?? []}}}
  );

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


//get all user tagged
export const getTaggedFriendsForJourney = async (journeyId) => {
  const cleanJourneyId = validateObjectId(journeyId, "journeyId");
  const usersCollection = await users();

  const docs = await usersCollection
    .find({ taggedJourneys: cleanJourneyId })
    .project({ _id: 1, username: 1 })
    .toArray();

  return docs.map((u) => ({
    _id: u._id.toString(),
    username: u.username,
  }));
};

//set the tagged friend
export const setJourneyTaggedFriends = async (
  currentUserId,
  journeyId,
  friendIds
) => {
  const cleanCurrentId = validateObjectId(currentUserId, "currentUserId");
  const cleanJourneyId = validateObjectId(journeyId, "journeyId");

  if (!Array.isArray(friendIds)) {
    throw inputError("friendIds must be an array");
  }

  const journeysCollection = await journeys();
  const journey = await journeysCollection.findOne({
    _id: new ObjectId(cleanJourneyId),
  });
  if (!journey) {
    throw inputError("Journey not found");
  }
  if (journey.userId.toString() !== cleanCurrentId) {
    throw inputError("Only the journey owner can tag friends on this trip");
  }

  const cleanFriendIds = [
    ...new Set(
      friendIds
        .map((id) => validateObjectId(id, "friendId"))
        .filter((id) => id !== cleanCurrentId)
    ),
  ];

  const usersCollection = await users();
  if (cleanFriendIds.length > 0) {
    const validCount = await usersCollection.countDocuments({
      _id: { $in: cleanFriendIds.map((id) => new ObjectId(id)) },
    });
    if (validCount !== cleanFriendIds.length) {
      throw inputError("One or more tagged friends do not exist");
    }
  }

  //remove the journeyId from anyone previously tagged
  await usersCollection.updateMany(
    { taggedJourneys: cleanJourneyId },
    { $pull: { taggedJourneys: cleanJourneyId } }
  );

  //add journeyId to the newly selected friends
  if (cleanFriendIds.length > 0) {
    await usersCollection.updateMany(
      { _id: { $in: cleanFriendIds.map((id) => new ObjectId(id)) } },
      { $addToSet: { taggedJourneys: cleanJourneyId } }
    );
  }

  return await getTaggedFriendsForJourney(cleanJourneyId);
};