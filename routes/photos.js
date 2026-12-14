import { Router } from "express";

import {
    requireAuthentication,
    requireJourneyOwnership
} from "../middleware.js";

const router = Router({ mergeParams: true });

router.route("/")
    .get(async (req, res) => {
        // Get all photos
    })
    .post(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            // Add a photo
        }
    );

router.route("/:photoId")
    .get(async (req, res) => {
        // Get a specific photo
    })
    .patch(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            // Update a photo
        }
    )
    .delete(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            // Delete a photo
        }
    );

export default router;