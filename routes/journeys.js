import { Router } from "express";
import * as helpers from "../utils/helpers.js";

import * as journeyData from "../data/journeys.js";

import { requireAuthentication,requireJourneyOwnership } from "../middleware.js";

const router = Router();

router.route("/")
  .get(async (req, res) => {
    // Get all journeys
    try{
        const journeys = await journeyData.getAllJourneys();
        return res.render("journeys", { journeys });
    } catch (e) {
        return res.status(500).render("error", { title: "Error", num: "500", error: e.message });
    }
  })
  .post(requireAuthentication,async (req, res) => {
    // Create a new journey
    let {start,
    destination,
    description,
    hashtags} = req.body ?? {};
    let userId = req.session.user._id;
    try{
        helpers.validateString(start);
        start = start.trim();
        helpers.validateString(destination);
        destination = destination.trim();
        helpers.validateString(description);
        description = description.trim();
        helpers.validateString(hashtags, "hashtags", true);

        hashtags = hashtags
            .split(",")
            .map(tag => tag.trim())
            .filter(tag => tag.length > 0);
        userId = helpers.validateObjectId(userId);
    }catch (e) {
        return res.status(400).render("error", { title: "Error", num: "400", error: e.message });
    }

    try{
        const newJourney = await journeyData.createJourney(
            userId,
            start,
            destination,
            description,
            hashtags)
        return res.redirect(`/journeys/${newJourney._id}`);
    } catch (e) {
        return res.status(500).render("error", { title: "Error", num: "500", error: e.message });
    }
    
  });

router.route("/create")
    .get(requireAuthentication, (req, res) => {
        return res.render("createJourney", {
            title: "Create Journey",
            isAuthenticated: true
        });
    });

router.route("/:journeyId")
  .get(async (req, res) => {
    // Get a specific journey by its ID
    let journeyId = req.params.journeyId;
    try {
        journeyId = helpers.validateObjectId(journeyId);
    } catch (e) {
        return res.status(400).render("error", { title: "Error", num: "400", error: e.message ?? String(e) });
    }
    try{
        const journey = await journeyData.getJourneyById(journeyId);
        const currentUserId = req.session.user?._id;
        const isOwner = currentUserId === journey.userId.toString();
        return res.render("journey", { 
            title: "Journey Details",
            journey: journey,
            isOwner: isOwner,
            isAuthenticated: Boolean(req.session.user)
        });
    }catch (e) {
        if (e.status === 404) {
            return res.status(404).render("error", { title: "Error", num: "404", error: e.message ?? String(e) });
        }
        return res.status(500).render("error", { title: "Error", num: "500", error:"Internal Server Error" });
    }


  })
  .patch(requireAuthentication,requireJourneyOwnership,async (req, res) => {
    // Update a specific journey by its ID
    const journeyId = req.journey._id.toString();
    const updateData = req.body ?? {};
    try{
        const updatedJourney = await journeyData.updateJourneyPatch(journeyId, updateData);
        return res.status(200).json(updatedJourney);
    } catch (e) {
        const status = e.status ?? 500;
        return res.status(status).render("error",
            {
                title: "Error",
                num: status.toString(),
                error: status===500? "Internal Server Error" : e.message ?? String(e)
            }
        )
    }

  })
  .delete(requireAuthentication,requireJourneyOwnership,async (req, res) => {
    // Delete a specific journey by its ID
    const journeyId = req.journey._id.toString();
    try{
        await journeyData.deleteJourneyById(journeyId);
        return res.status(200).json({ deleted: true,
            journeyId: journeyId
         });
    } catch (e) {
        const status = e.status ?? 500;
        return res.status(status).render("error",
            {
                title: "Error",
                num: status.toString(),
                error: status===500? "Internal Server Error" : e.message ?? String(e)
            }
        )
    }


  });
router.route("/:journeyId/edit")
    .get(
        requireAuthentication,
        requireJourneyOwnership,
        (req, res) => {
            return res.render("editJourney", {
                title: "Edit Journey",
                journey: req.journey,
                isOwner: true,
                isAuthenticated: true
            });
        }
    );
router.route("/user/:userId")
  .get(async (req, res) => {
    // Get journeys created by a specific user
    let userId = req.params.userId;
    try {
        userId = helpers.validateObjectId(userId);
    } catch (e) {
        return res.status(400).render("error", { title: "Error", num: "400", error: e.message ?? String(e) });
    }
    const currentUserId = req.session.user?._id;
    const isOwner = currentUserId === userId;
  });
router.route("/:journeyId/like")
  .post(async (req, res) => {
    // Like a journey

  })
  .delete(async (req, res) => {
    // Unlike a journey

  });


export default router;
    


