import { Router } from "express";
import {
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
  isFollowing,
} from "../data/follows.js";
import { validateObjectId } from "../utils/helpers.js";
import { requireAuthentication } from "../middleware.js";

const router = Router();

const wantsJson = (req) =>
  req.xhr ||
  (req.headers.accept && req.headers.accept.includes("application/json"));

//POST /follows/:userId/follow， follow a target user
router.post("/:userId/follow", async (req, res) => {
  if (!req.session.user) {
    if (wantsJson(req)) {
      return res.status(401).json({ error: "You must be signed in to follow users" });
    }
    return res.redirect("/signin");
  }

  let currentUserId;
  let targetUserId;
  try {
    currentUserId = validateObjectId(req.session.user._id, "currentUserId");
    targetUserId = validateObjectId(req.params.userId, "userId");
  } catch (e) {
    if (wantsJson(req)) {
      return res.status(400).json({ error: e.message });
    }
    return res.status(400).render("error", {
      title: "Error",
      num: "400",
      error: e.message,
    });
  }

  try {
    const result = await followUser(currentUserId, targetUserId);
    const followers = await getFollowers(targetUserId);

    if (wantsJson(req)) {
      return res.status(200).json({
        ...result,
        followersCount: followers.length,
      });
    }
    return res.redirect(`/users/${targetUserId}`);
  } catch (e) {
    if (e.isInputError) {
      const status = e.message.toLowerCase().includes("not found") ? 404 : 400;
      if (wantsJson(req)) {
        return res.status(status).json({ error: e.message });
      }
      return res.status(status).render("error", {
        title: "Error",
        num: String(status),
        error: e.message,
      });
    }
    if (wantsJson(req)) {
      return res.status(500).json({ error: "Internal server error" });
    }
    return res.status(500).render("error", {
      title: "Error",
      num: "500",
      error: "Internal server error",
    });
  }
});

// POST /follows/:userId/unfollow, unfollow a target user
router.post("/:userId/unfollow", async (req, res) => {
  if (!req.session.user) {
    if (wantsJson(req)) {
      return res.status(401).json({ error: "You must be signed in to unfollow users" });
    }
    return res.redirect("/signin");
  }

  let currentUserId;
  let targetUserId;
  try {
    currentUserId = validateObjectId(req.session.user._id, "currentUserId");
    targetUserId = validateObjectId(req.params.userId, "userId");
  } catch (e) {
    if (wantsJson(req)) {
      return res.status(400).json({ error: e.message });
    }
    return res.status(400).render("error", {
      title: "Error",
      num: "400",
      error: e.message,
    });
  }

  try {
    const result = await unfollowUser(currentUserId, targetUserId);
    const followers = await getFollowers(targetUserId);

    if (wantsJson(req)) {
      return res.status(200).json({
        following: false,
        ...result,
        followersCount: followers.length,
      });
    }
    return res.redirect(`/users/${targetUserId}`);
  } catch (e) {
    if (e.isInputError) {
      const status = e.message.toLowerCase().includes("not found") ? 404 : 400;
      if (wantsJson(req)) {
        return res.status(status).json({ error: e.message });
      }
      return res.status(status).render("error", {
        title: "Error",
        num: String(status),
        error: e.message,
      });
    }
    if (wantsJson(req)) {
      return res.status(500).json({ error: "Internal server error" });
    }
    return res.status(500).render("error", {
      title: "Error",
      num: "500",
      error: "Internal server error",
    });
  }
});

// GET /follows/:userId/followers, ge the list of followers for a user
router.get("/:userId/followers", requireAuthentication, async (req, res) => {
  let targetUserId;
  try {
    targetUserId = validateObjectId(req.params.userId, "userId");
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  try {
    const followers = await getFollowers(targetUserId);
    return res.status(200).json({
      userId: targetUserId,
      count: followers.length,
      followers,
    });
  } catch (e) {
    if (e.isInputError) {
      const status = e.message.toLowerCase().includes("not found") ? 404 : 400;
      return res.status(status).json({ error: e.message });
    }
    return res.status(500).json({ error: "Internal server error" });
  }
});

// GET /follows/:userId/following, get the list of user that targetUserId follow
router.get("/:userId/following", requireAuthentication, async (req, res) => {
  let targetUserId;
  try {
    targetUserId = validateObjectId(req.params.userId, "userId");
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  try {
    const following = await getFollowing(targetUserId);
    return res.status(200).json({
      userId: targetUserId,
      count: following.length,
      following,
    });
  } catch (e) {
    if (e.isInputError) {
      const status = e.message.toLowerCase().includes("not found") ? 404 : 400;
      return res.status(status).json({ error: e.message });
    }
    return res.status(500).json({ error: "Internal server error" });
  }
});

// GET /follows/:userId/status, check if logged in user follow targetUserId
router.get("/:userId/status", requireAuthentication, async (req, res) => {
  let currentUserId;
  let targetUserId;
  try {
    currentUserId = validateObjectId(req.session.user._id, "currentUserId");
    targetUserId = validateObjectId(req.params.userId, "userId");
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  try {
    const following = await isFollowing(currentUserId, targetUserId);
    return res.status(200).json({ following });
  } catch (e) {
    if (e.isInputError) {
      return res.status(400).json({ error: e.message });
    }
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;