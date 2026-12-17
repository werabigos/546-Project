import { Router } from "express";
import {
    requireAuthentication,
    requireJourneyOwnership
} from "../middleware.js";
import * as mapPointsData from "../data/mapPoints.js";
import * as photosData from "../data/photos.js";
import exifr from "exifr";
import fs from "fs";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
const router = Router({ mergeParams: true });
import { readFile } from "node:fs/promises";

const uploadDir = "public/photos";
fs.mkdirSync(uploadDir, { recursive: true });

// multer setup for photos
const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            fs.mkdirSync(uploadDir, { recursive: true });
            cb(null, uploadDir);
        },
        filename: (req, file, cb) => 
            cb(null, randomUUID() + path.extname(file.originalname).toLowerCase())
    }),
    limits: { fileSize: 10 * 1024 * 1024},
    // TODO file filter for png, jpeg, heic..
});

const handlePhotoUpload = (req, res, next) => {
    upload.single("photo")(req, res, (err) => {
        if (err) {
            return res.status(400).json({ error: err.message || "File upload error" });
        }
        next();
    });
};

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
    .post(requireAuthentication, requireJourneyOwnership, handlePhotoUpload, async (req, res) => {
        // Add a map point
        try{
            if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
                return res.status(400).json({
                    error: "Invalid request body"
                });
            }
            const journeyId = req.params.journeyId;
            // parse photo for metadata
            let metadata = {};
            if (req.file) {
                try {
                    // close "file" after reading, or app will crash on photo upload
                    metadata = (await exifr.parse(await fs.promises.readFile(req.file.path))) || {};
                } catch {
                    metadata = {};
                }
            }
            const {latitude, longitude, timestamp, description="", caption=""} = req.body;
            let lat;
            let long;
            let time;
            // convert lat, long to numbers from strings
            if (latitude !== undefined && latitude !== "") lat = Number(latitude); else lat = metadata.latitude;
            if (longitude !== undefined && longitude !== "") long = Number(longitude); else long = metadata.longitude;
            if (timestamp) time = timestamp; else time = metadata.DateTimeOriginal;

            // require user to enter info manually if metadata doesn't go through
            const missing = [];
            if (lat === undefined || lat === null || Number.isNaN(lat)) missing.push("latitude");
            if (long === undefined || long === null || Number.isNaN(long)) missing.push("longitude");
            if (!time) missing.push("time photo was taken");
            if (missing.length > 0) {
                // tell user what they need to enter manually
                return res.status(400).json({error: `Please enter: ${missing.join(", ")}`, needsManual: true});
            }

            if (typeof caption !== "string" || caption.trim().length > 500) {
                return res.status(400).json({ error: "Caption cannot exceed 500 characters" });
            }
            const newMapPoint = await mapPointsData.addMapPoints(journeyId, [lat, long], description, time);
            if (req.file) {
                await photosData.addPhoto(journeyId, newMapPoint._id.toString(), `/public/photos/${req.file.filename}`, time, caption);
            }
            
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