import { Router } from "express";
import * as helpers from "../utils/helpers.js";
import * as journeyData from "../data/journeys.js";
import { getCommentsByJourneyId } from "../data/comments.js";

import { requireAuthentication,requireJourneyOwnership } from "../middleware.js";

const router = Router();

router.route("/")
  .get(requireAuthentication, async (req, res) => {
    // Get all journeys
    try{
        // a user must exist, or we'd be redirected by middleware
        const userId = req.session.user._id;
        const journeys = await journeyData.getAllJourneys();
        return res.render("journeys/journey", { 
            journeys: journeys
        });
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
        helpers.validateString(start, "start");
        start = start.trim();
        helpers.validateString(destination, "destination");
        destination = destination.trim();
        helpers.validateString(description, "description");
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
        const status = e.status ?? (e.isInputError ? 400 : 500);
        return res.status(status).render(
            "error",
            { title: "Error", num: status.toString(), error: status === 500 ? "Internal Server Error" : e.message }
        )
    }
    
  });

router.route("/create")
    .get(requireAuthentication, (req, res) => {
        return res.render("journeys/createJourneys", {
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
        const comments = await getCommentsByJourneyId(journeyId);
        const currentUserId = req.session.user?._id;
        const isOwner = currentUserId === journey.userId.toString();
        const isLiked = currentUserId ? await journeyData.isLikedJourneyByUser(currentUserId, journeyId) : false;
        return res.render("journeys/journey", { 
            title: "Journey Details",
            journey: journey,
            isOwner: isOwner,
            isLiked: isLiked,
            comments: comments,
            isAuthenticated: Boolean(req.session.user),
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
        const status = e.status ?? (e.isInputError ? 400 : 500);
        return res.status(status).json({
            error: status === 500
                ? "Internal Server Error"
                : e.message
});
    }

  })
  .delete(requireAuthentication,requireJourneyOwnership,async (req, res) => {
    // Delete a specific journey by its ID
    const journeyId = req.journey._id.toString();
    const userId = req.session.user?._id;
    try{
        await journeyData.deleteJourneyById(journeyId);
        return res.status(200).json({ 
            deleted: true,
            userId: userId,
            journeyId: journeyId
         });
    } catch (e) {
        const status = e.status ?? (e.isInputError ? 400 : 500);
        return res.status(status).json({
            error: status === 500
                ? "Internal Server Error"
                : e.message
        });
    }


  });
router.route("/:journeyId/edit")
    .get(
        requireAuthentication,
        requireJourneyOwnership,
        (req, res) => {
            return res.render("journeys/editJourney", {
                title: "Edit Journey",
                journey: req.journey,
                isOwner: true,
                isAuthenticated: true
            });
        }
    );
router.route("/:journeyId/like")
  .post(requireAuthentication,async (req, res) => {
    // Like a journey
    const journeyId = req.params.journeyId;
    const userId = req.session.user?._id;
    try{
        const result = await journeyData.likeJourney(userId, journeyId);
        return res.status(200).json(result);

    }catch(e){
        const status = e.status ?? (e.isInputError ? 400 : 500);
        return res.status(status).json({
            error: status === 500 ? "Internal Server Error" : e.message
        });
    }


  })
  .delete(requireAuthentication,async (req, res) => {
    // Unlike a journey
    const journeyId = req.params.journeyId;
    const userId = req.session.user?._id;
    try{
        const result = await journeyData.unlikeJourney(userId,journeyId);
        return res.status(200).json(result);
    }catch(e){
        const status = e.status ?? (e.isInputError ? 400 : 500);
        return res.status(status).json({
            error: status === 500 ? "Internal Server Error" : e.message
        });
    }
  });


export default router;
    


