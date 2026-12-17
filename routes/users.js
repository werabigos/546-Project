import express from "express";
import { ObjectId } from "mongodb";
import { requireAuthentication } from "../middleware.js";
import * as helpers from "../utils/helpers.js";
import { getLikedJourneysByUserId } from "../data/journeys.js";
import { journeys, users } from "../config/mongoCollections.js";
import { getFollowers, getFollowing, isFollowing } from "../data/follows.js";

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
      .sort({ createdOn: -1, _id: -1 })
      .toArray();
    const followers = await getFollowers(cleanUserId);
    const following = await getFollowing(cleanUserId);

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
      likedJourneys,
      followers: followers,
      followersCount: followers?.length ?? 0,
      following: following,
      followingCount: following?.length ?? 0,
      isOwnProfile: true,
    });
  } catch (e) {
    return res.status(500).render("error", {
      title: "Error",
      num: "500",
      error: "Internal server error",
    });
  }
});

// GET /users/:userId shows another user's profile
router.route("/users/:userId").get(async (req, res) => {
  console.log("ENTER USER PROFILE ROUTE");
  try {
    const targetId = helpers.validateObjectId(req.params.userId, "userId");
    const usersCollection = await users();
    const target = await usersCollection.findOne({
      _id: new ObjectId(targetId),
    });
    if (!target)
      return res.status(404).render("error", {
        title: "Error",
        num: "404",
        error: "User not found",
      });

    const journeysCollection = await journeys();
    const targetJourneys = await journeysCollection
      .find({ userId: target._id })
      .sort({ createdOn: -1, _id: -1 })
      .toArray();

    const followers = await getFollowers(targetId);
    const following = await getFollowing(targetId);
    const iFollow = req.session.user
      ? await isFollowing(req.session.user._id, targetId)
      : false;

    res.render("profile", {
      title: "Profile",
      isAuthenticated: Boolean(req.session.user),
      displayPreferences: target.displayPreferences,
      createdOn: helpers.formatMDY(new Date(target.createdOn)),
      username: target.username,
      journeys: targetJourneys,
      followers: followers,
      followersCount: followers?.length ?? 0,
      following: following,
      followingCount: following?.length ?? 0,
      isFollowing: iFollow,
      isOwnProfile: req.session.user?._id === targetId,
      targetId,
    });
  } catch (e) {
    if (e.isInputError) {
      return res.status(400).render("error", {
        title: "Error",
        num: "400",
        error: e.message,
      });
    }
    return res.status(500).render("error", {
      title: "Error",
      num: "500",
      error: "Internal server error",
    });
  }
});

export default router;
