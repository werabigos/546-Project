import * as helpers from "../utils/helpers.js";
import { journeys, users } from "../config/mongoCollections.js";
import { ObjectId } from "mongodb";

const validateHashtags = (hashtags) => {
  if (!Array.isArray(hashtags)) {
    throw helpers.inputError("Hashtags must be an array");
  }
  if (hashtags.length > 20) {
    throw helpers.inputError("Cannot exceed 20 hashtags");
  }
  return hashtags.map((tag) => {
    helpers.validateString(tag, "hashtag");
    const clean = tag.trim().replace(/^#+/, "");
    helpers.checkBetweenRange(clean.length, "hashtag", 1, 30);
    if (!/^[a-zA-Z0-9_-]+$/.test(clean)) {
      throw helpers.inputError(
        `Hashtag "${clean}" can only contain letters, numbers, underscores, or hyphens`
      );
    }
    return clean;
  });
};

// Create a new journey for a user
export const createJourney = async (
    userId,
    start,
    destination,
    description,
    hashtags = [],
) => {
    userId = helpers.validateObjectId(userId, "userId");
    if (helpers.validateString(start, "start")) {
    throw helpers.inputError(
        "Start location must be a non-empty string"
        );
    }
    start = start.trim();
    
    if (helpers.validateString(destination, "destination")) {
        throw helpers.inputError(
            "Destination must be a non-empty string"
        );
    }
    destination = destination.trim();


    if (helpers.validateString(description, "description")) {
        throw helpers.inputError(
            "Description must be a non-empty string"
        );
    }
    description = description.trim();

    helpers.checkBetweenRange(start.length, "start", 1, 100);
    helpers.checkBetweenRange(destination.length, "destination", 1, 100);
    helpers.checkBetweenRange(description.length, "description", 1, 2000);
    hashtags = validateHashtags(hashtags);

    if (!Array.isArray(hashtags)) {
        throw helpers.inputError("Hashtags must be an array");
    }
    hashtags = hashtags.map(tag => {
        if (helpers.validateString(tag, "hashtag")) {
            throw helpers.inputError("Each hashtag must be a non-empty string");
        }
        return tag.trim();
    });
    const newJourney = {
        userId:new ObjectId(userId),
        start,
        destination,
        description,
        hashtags,
        likesCount:0,
        createdOn: new Date(),
        mapPoints:[],
        comments: []
    };
    const journeysCollection = await journeys();
    const usersCollection = await users();
    const user = await usersCollection.findOne({ _id: new ObjectId(userId) });
    if (!user) {
        throw helpers.inputError("User not found");
    }
    const insertInfo = await journeysCollection.insertOne(newJourney);
    if (!insertInfo.acknowledged || !insertInfo.insertedId) {
        throw helpers.inputError("Could not add journey");
    }
    const userUpdateInfo = await usersCollection.updateOne(
        { _id: new ObjectId(userId) },
        {
        $addToSet: {
            createdJourneys: insertInfo.insertedId.toString()
        }
    }
    );
    if (!userUpdateInfo.acknowledged || userUpdateInfo.modifiedCount === 0) {
        throw helpers.inputError("Could not update user with new journey");
    }
    return await journeysCollection.findOne({ _id: insertInfo.insertedId });
};

// Get a journey by its ID
export const getJourneyById = async (journeyId) => {
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    const journeysCollection = await journeys();
    const journey = await journeysCollection.findOne({ _id: new ObjectId(journeyId) });
    if (!journey) {
        const error = new Error("Journey not found");
        error.status = 404;
        throw error;
    }
    return journey;
};

// Get all journeys sorted by creation date (most recent first)
export const getAllJourneys = async () => {
    const journeysCollection = await journeys();
    return await journeysCollection.find({}).sort({ createdOn: -1 }).toArray();
};

// Get all journeys created by a specific user (most recent first)
export const getJourneysByUserId = async (userId) => {
    userId = helpers.validateObjectId(userId, "userId");
    const journeysCollection = await journeys();
    const userJourneys = await journeysCollection
        .find({ userId: new ObjectId(userId) })
        .sort({ createdOn: -1, _id: -1 })
        .toArray();
    return userJourneys;
};

export const updateJourneyPatch = async (journeyId, updateData) => {
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    if (
        !updateData ||
        typeof updateData !== "object" ||
        Array.isArray(updateData) ||
        Object.keys(updateData).length === 0
    ) {
        throw helpers.inputError("Update data must be a non-empty object");
    }

    const updateFields = {};

    if (Object.hasOwn(updateData, "start")) {
        helpers.validateString(updateData.start, "start");
        const cleanStart = updateData.start.trim();
        helpers.checkBetweenRange(cleanStart.length, "start", 1, 100);
        updateFields.start = cleanStart;
    }

    if (Object.hasOwn(updateData, "destination")) {
        helpers.validateString(updateData.destination, "destination");
        const cleanDest = updateData.destination.trim();
        helpers.checkBetweenRange(cleanDest.length, "destination", 1, 100);
        updateFields.destination = cleanDest;
    }

    if (Object.hasOwn(updateData, "description")) {
        helpers.validateString(updateData.description, "description");
        const cleanDesc = updateData.description.trim();
        helpers.checkBetweenRange(cleanDesc.length, "description", 1, 2000);
        updateFields.description = cleanDesc;
    }

    if (Object.hasOwn(updateData, "hashtags")) {
        updateFields.hashtags = validateHashtags(updateData.hashtags);
    }

    if (Object.keys(updateFields).length === 0) {
        throw helpers.inputError("No valid fields to update");
    }

    const journeysCollection = await journeys();
    const updateInfo = await journeysCollection.findOneAndUpdate(
        { _id: new ObjectId(journeyId) },
        { $set: updateFields },
        { returnDocument: "after" }
    );

    if (!updateInfo) {
        const error = new Error("Journey not found");
        error.status = 404;
        throw error;
    }

    return updateInfo;
};

// Delete a journey by its ID
export const deleteJourneyById = async (journeyId) => {
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    const journeysCollection = await journeys();
    const usersCollection = await users();
    const deleteInfo = await journeysCollection.findOneAndDelete({ _id: new ObjectId(journeyId) });
    if (!deleteInfo) {
        const error = new Error("Journey not found");
        error.status = 404;
        throw error;
    }
    await usersCollection.updateOne(
    { _id: deleteInfo.userId },
    {
        $pull: {
            createdJourneys: journeyId
        }
    }
);
    await usersCollection.updateMany(
        { likedJourneys: journeyId },
        {
            $pull: {
                likedJourneys: journeyId
            }
        }
    );
    return { deleted:true};
}
// Like a journey for a specific user
export const likeJourney = async (userId, journeyId) => {
    userId = helpers.validateObjectId(userId, "userId");
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    const isLiked = await isLikedJourneyByUser(userId, journeyId);
    if (isLiked) {
        const error = new Error("You have already liked this journey");
        error.status = 409;
        throw error;
    }
    const usersCollection = await users();
    const journeysCollection = await journeys();
    const updateResult = await usersCollection.updateOne(
        { _id: new ObjectId(userId) },
        { $addToSet: { likedJourneys: journeyId } }
    );
    if (updateResult.matchedCount === 0) {
    const error = new Error("User not found");
    error.status = 404;
    throw error;
    }

    if (updateResult.modifiedCount === 0) {
        const error = new Error("Journey already liked");
        error.status = 409;
        throw error;
    }
    const updatedJourney = await journeysCollection.findOneAndUpdate(
    { _id: new ObjectId(journeyId) },
    {
        $inc: {
            likesCount: 1
        }
    },
    { returnDocument: "after" }
    );
    if (!updatedJourney) {
        await usersCollection.updateOne(
            { _id: new ObjectId(userId) },
            { $pull: { likedJourneys: journeyId } }
        );
        const error = new Error("Journey not found");
        error.status = 404;
        throw error;
    }
    return {
    liked: true,
    likesCount: updatedJourney.likesCount
    };
};

// Unlike a journey for a specific user
export const unlikeJourney = async (userId, journeyId) => {
    userId = helpers.validateObjectId(userId, "userId");
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    const usersCollection = await users();
    const journeysCollection = await journeys();
    const updateResult = await usersCollection.updateOne(
        { _id: new ObjectId(userId) },
        { $pull: { likedJourneys: journeyId } }
    );
    if (updateResult.matchedCount === 0) {
        const error = new Error("User not found");
        error.status = 404;
        throw error;
    }
    if (updateResult.modifiedCount === 0) {
        const error = new Error("Journey not liked or User not found");
        error.status = 409;
        throw error;
    }
    const updatedJourney = await journeysCollection.findOneAndUpdate(
        { _id: new ObjectId(journeyId) },
        {
            $inc: {
                likesCount: -1
            }
        },
        { returnDocument: "after" }
    );
    if (!updatedJourney) {
        const error = new Error("Journey not found");
        error.status = 404;
        throw error;
    }
    return {
        liked: false,
        likesCount: updatedJourney.likesCount
    };
};

// Check if a journey is liked by a specific user
export const isLikedJourneyByUser = async (userId, journeyId) => {
    userId = helpers.validateObjectId(userId, "userId");
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    const usersCollection = await users();
    const user = await usersCollection.findOne({ _id: new ObjectId(userId) });
    if (!user) {
        const error = new Error("User not found");
        error.status = 404;
        throw error;
    }
    return (user.likedJourneys || []).includes(journeyId);
};

// Get all journeys liked by a specific user
export const getLikedJourneysByUserId = async (userId) => {
    userId = helpers.validateObjectId(userId, "userId");
    const usersCollection = await users();
    const user = await usersCollection.findOne({ _id: new ObjectId(userId) });
    if (!user) {
        const error = new Error("User not found");
        error.status = 404;
        throw error;
    }
    return user.likedJourneys || [];
};




export default {
    createJourney,
    getJourneyById,
    getJourneysByUserId,
    getAllJourneys,
    updateJourneyPatch,
    deleteJourneyById,
    likeJourney,
    unlikeJourney,
    getLikedJourneysByUserId,
    isLikedJourneyByUser
};





