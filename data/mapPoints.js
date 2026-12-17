import * as helpers  from "../utils/helpers.js";
import { journeys} from "../config/mongoCollections.js";
import { ObjectId } from "mongodb";

// Add a new map point to a journey
export const addMapPoints = async (
    journeyId,
    coordinates,
    description,
    timestamp=null
    ) => {
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    coordinates = helpers.validateCoordinates(coordinates);
    if (timestamp !== null) {
        timestamp = helpers.formatTimestamp(new Date(timestamp));
    }
    helpers.validateString(description, "description", true)
    description = description.trim();
    if (description.length > 500) {
        throw helpers.inputError("description cannot exceed 500 characters");
    }
    const newMapPoint = {
        _id: new ObjectId(),
        journeyId: new ObjectId(journeyId),
        coordinates,
        timestamp,
        description,
        coverPhoto:null,
        photos:[]
    };
    const journeyCollection = await journeys();
    const insertResult = await journeyCollection.updateOne(
        { _id: new ObjectId(journeyId) },
        { $push: { mapPoints: newMapPoint } }
    );
    if (insertResult.modifiedCount === 0 || !insertResult.acknowledged ) {
        throw helpers.inputError("Failed to add map point to the journey");
    }
    if (insertResult.matchedCount === 0) {
        const error = new Error("Journey not found");
        error.status = 404;
        throw error;
    }
    return newMapPoint;
}


// Update a map point within a journey
export const updateMapPoint = async (journeyId, mapPointId, updatedFields) => {
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    mapPointId = helpers.validateObjectId(mapPointId, "mapPointId");
    if(
        !updatedFields ||
        typeof updatedFields !== "object" ||
        Array.isArray(updatedFields)
    ){
        throw helpers.inputError("Invalid updated fields");
    }
    const updateData = {};
    if (Object.hasOwn(updatedFields, "description")) {
        helpers.validateString(updatedFields.description, "description", true);
        const cleanDesc = updatedFields.description.trim();
        if (cleanDesc.length > 500) {
            throw helpers.inputError("description cannot exceed 500 characters");
        }
        updateData["mapPoints.$.description"] = cleanDesc;
    }
    if (Object.hasOwn(updatedFields, "coordinates")) {
        if (!helpers.validateCoordinates(updatedFields.coordinates)) {
            throw helpers.inputError("Invalid coordinates");
        }
        updateData["mapPoints.$.coordinates"] = updatedFields.coordinates;
    }
    if( Object.hasOwn(updatedFields, "timestamp")) {
        // prevent dates in the future
        if (new Date(updatedFields.timestamp) > new Date()) {
            throw helpers.inputError("Date cannot be in the future");
        }
        updateData["mapPoints.$.timestamp"] =
            helpers.formatTimestamp(new Date(updatedFields.timestamp));
    }
    if (Object.keys(updateData).length === 0) {
        throw helpers.inputError("No valid fields to update");
    }
    const journeyCollection = await journeys();
    const updateResult = await journeyCollection.updateOne(
    {
        _id: new ObjectId(journeyId),
        "mapPoints._id": new ObjectId(mapPointId)
    },
    {
        $set: updateData
    }
);
    if (updateResult.matchedCount === 0 || !updateResult.acknowledged) {
        throw helpers.inputError("Failed to update map point");
    }
    if (updateResult.matchedCount === 0) {
        const error = new Error("Journey or map point not found");
        error.status = 404;
        throw error;
    }
    return true;
}

// Remove a map point from a journey
export const removeMapPoint = async (journeyId, mapPointId) => {
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    mapPointId = helpers.validateObjectId(mapPointId, "mapPointId");
    const journeyCollection = await journeys();
    const updateResult = await journeyCollection.updateOne(
        { _id: new ObjectId(journeyId) },
        { $pull: { mapPoints: { _id: new ObjectId(mapPointId) } } }
    );
    if (!updateResult.acknowledged) {
        throw helpers.inputError("Failed to remove map point");
    }
    if (updateResult.modifiedCount === 0) {
        const error = new Error("Journey or map point not found");
        error.status = 404;
        throw error;
    }
    return true;
};

// Get all map points for a specific journey
export const getAllMapPoints = async (journeyId) => {
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    const journeyCollection = await journeys();
    const journey = await journeyCollection.findOne({ _id: new ObjectId(journeyId) });
    if (!journey) {
        const error = new Error("Journey not found");
        error.status = 404;
        throw error;
    }
    return journey.mapPoints || [];
};

// Get a specific map point by its ID within a journey
export const getMapPointById = async (journeyId, mapPointId) => {
    journeyId = helpers.validateObjectId(journeyId, "journeyId");
    mapPointId = helpers.validateObjectId(mapPointId, "mapPointId");
    const journeyCollection = await journeys();
    const journey = await journeyCollection.findOne({ _id: new ObjectId(journeyId) });
    if (!journey) {
        const error = new Error("Journey not found");
        error.status = 404;
        throw error;
    }
    const mapPoint = (journey.mapPoints || []).find(mp => mp._id.toString() === mapPointId);
    if (!mapPoint) {
        const error = new Error("Map point not found");
        error.status = 404;
        throw error;
    }
    return mapPoint;
};


export default{
    addMapPoints,
    updateMapPoint,
    removeMapPoint,
    getAllMapPoints,
    getMapPointById
}







