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
            if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
                return res.status(400).json({
                    error: "Invalid request body"
                });
            }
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
        try{
            const journeyId = req.params.journeyId;
            const mapPointId = req.params.mapPointId;
            const mapPoint = await mapPointsData.getMapPointById(journeyId,mapPointId);
            return res.status(200).json(mapPoint);
        }catch(e){
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            });
        }
        })
    .patch(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Update a map point
        
        try{
            const journeyId = req.params.journeyId;
            const mapPointId = req.params.mapPointId;
            if (
                !req.body ||
                typeof req.body !== "object" ||
                Array.isArray(req.body)
            ) {
                return res.status(400).json({
                    error: "Invalid request body"
                });
            }
            const {description, coordinates, timestamp} = req.body;
            const updatedMapPoint = await mapPointsData.updateMapPoint(journeyId, mapPointId, {description, coordinates, timestamp});
            return res.status(200).json(updatedMapPoint);
        }catch(e){
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            });
        }
    })
    .delete(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Delete a map point
        try{
            const journeyId = req.params.journeyId;
            const mapPointId = req.params.mapPointId;
            await mapPointsData.removeMapPoint(journeyId,mapPointId);
            res.status(200).json({ deleted: true });
        }catch(e){
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            });
        }
    });
export default router;