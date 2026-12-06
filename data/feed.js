import { ObjectId } from "mongodb";
import { journeys, users } from "../config/mongoCollections.js";
import { getFollowing } from "./follows.js";
import { validateObjectId, inputError } from "../utils/helpers.js";

const validatePagination = (limit, skip) => {
  if (
    typeof limit !== "number" ||
    !Number.isInteger(limit) ||
    limit <= 0 ||
    limit > 100
  ) {
    throw inputError("limit must be an integer between 1 and 100");
  }
  if (typeof skip !== "number" || !Number.isInteger(skip) || skip < 0) {
    throw inputError("skip must be a non-negative integer");
  }
};

const attachAuthorsAndFormat = async (journeyDocs) => {
  if (!journeyDocs.length) return [];

  const uniqueAuthorIds = [
    ...new Set(journeyDocs.map((j) => j.userId.toString())),
  ].map((id) => new ObjectId(id));

  const usersCollection = await users();
  const authors = await usersCollection
    .find(
      { _id: { $in: uniqueAuthorIds } },
      { projection: { _id: 1, username: 1 } }
    )
    .toArray();

  const authorMap = new Map(
    authors.map((u) => [u._id.toString(), u.username])
  );

  return journeyDocs.map((journey) => {
    const authorIdStr = journey.userId.toString();
    return {
      ...journey,
      _id: journey._id.toString(),
      userId: authorIdStr,
      username: authorMap.get(authorIdStr) || "Unknown User",
    };
  });
};

//get journey posted by users that currentUserId follows, the most recent first
export const getFollowingFeed = async (userId, limit = 20, skip = 0) => {
  userId = validateObjectId(userId, "userId");
  validatePagination(limit, skip);

  const followingList = await getFollowing(userId);
  if (followingList.length === 0) {
    return [];
  }

  const followingObjectIds = followingList.map((u) => new ObjectId(u._id));
  const journeysCollection = await journeys();

  const feedJourneys = await journeysCollection
    .find({ userId: { $in: followingObjectIds } })
    .sort({ createdOn: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  return await attachAuthorsAndFormat(feedJourneys);
};

//get global explore feed of all journey, most recent first
export const getExploreFeed = async (limit = 20, skip = 0) => {
  validatePagination(limit, skip);

  const journeysCollection = await journeys();
  const allJourneys = await journeysCollection
    .find({})
    .sort({ createdOn: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  return await attachAuthorsAndFormat(allJourneys);
};

//get home feed: prioritized following feed, falling back to explore feed if empty
export const getHomeFeed = async (userId, limit = 20, skip = 0) => {
  userId = validateObjectId(userId, "userId");
  validatePagination(limit, skip);

  const followingFeed = await getFollowingFeed(userId, limit, skip);
  if (followingFeed.length > 0) {
    return {
      feedType: "following",
      journeys: followingFeed,
    };
  }

  const exploreFeed = await getExploreFeed(limit, skip);
  return {
    feedType: "explore",
    journeys: exploreFeed,
  };
};

export default {
  getFollowingFeed,
  getExploreFeed,
  getHomeFeed,
};