import { Router } from "express";
import {
    requireAuthentication,
    requireJourneyOwnership
} from "../middleware.js";
import * as mapPointsData from "../data/mapPoints.js";
import * as journeysData from "../data/journeys.js";
import * as helpers from "../utils/helpers.js";
const router = Router({ mergeParams: true });

// Routes for all map points within a specific journey
router.route("/")
    .get(requireAuthentication, async (req, res) => {
        // Get all map points
        try {
            const journeyId = req.params.journeyId;
            const mapPoints = await mapPointsData.getAllMapPoints(journeyId);
            return res.status(200).json(mapPoints);
        } catch (e) {
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            })
        }
    })
    .post(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Add a map point
        try{
            const journeyId = req.params.journeyId;
            const { coordinates, timestamp, description } = req.body;
            const newMapPoint = await mapPointsData.addMapPoints(journeyId, coordinates, timestamp, description);
            return res.status(201).json(newMapPoint);
        }catch(e){
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            });
        }
    });

// Routes for specific map points
router.route("/:mapPointId")
    .get(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Get a specific map point
    })
    .patch(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Update a map point
    })
    .delete(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Delete a map point
    });

export default router;