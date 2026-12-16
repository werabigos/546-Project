import express from "express";
import { ObjectId } from "mongodb";
import { requireAuthentication } from "../middleware.js";
import * as helpers from "../utils/helpers.js";
import { journeys } from "../config/mongoCollections.js";
import { getLikedJourneysByUserId } from "../data/journeys.js";

const router = express.Router();
// GET /profile uses requireAuthentication.
router.route("/profile").get(requireAuthentication, async (req, res) => {
  const user = req.session.user;
  if (!user) return res.redirect("/");
  try {
    const cleanUserId = helpers.validateObjectId(user._id, "userId");
    const journeysCollection = await journeys();
    const userJourneys = await journeysCollection
      .find({ userId: new ObjectId(cleanUserId) })
      .sort({ createdAt: -1, _id: -1 })
      .toArray();

    const likedIds = await getLikedJourneysByUserId(cleanUserId);
    const likedJourneys = await journeysCollection
      .find({ _id: { $in: likedIds.map((id) => new ObjectId(id)) } })
      .sort({ createdOn: -1, _id: -1 })
      .toArray();

    res.render("profile", {
      title: "Profile",
      isAuthenticated: true,
      displayPreferences: user.displayPreferences,
      createdOn: helpers.formatMDY(new Date(user.createdOn)),
      username: user.username,
      journeys: userJourneys,
      likedJourneys
    });
  } catch (e) {
    return res
      .status(500)
      .render("error", {
        title: "Error",
        num: "500",
        error: "Internal server error",
      });
  }
});

export default router;
