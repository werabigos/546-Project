import { Router } from "express";
import {
  getRecommendedFeed,
  getFriendsFeed,
  getFollowingFeed,
} from "../data/feed.js";
import { validateObjectId, inputError } from "../utils/helpers.js";
import { requireAuthentication } from "../middleware.js";
import { searchJourneys } from "../data/search.js";

const router = Router();

router.use(requireAuthentication);

const wantsJson = (req) =>
  req.xhr ||
  (req.headers.accept && req.headers.accept.includes("application/json"));

const parseFeedOptions = (query) => {
  const limit =
    query.limit !== undefined ? Number.parseInt(query.limit, 10) : 20;
  const skip =
    query.skip !== undefined ? Number.parseInt(query.skip, 10) : 0;

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw inputError("limit must be an integer between 1 and 100");
  }
  if (!Number.isInteger(skip) || skip < 0) {
    throw inputError("skip must be a non-negative integer");
  }

  const options = { limit, skip };

  if (query.days !== undefined) {
    if (query.days === "all" || query.days === "null") {
      options.days = null;
    } else {
      const days = Number(query.days);
      if (!Number.isFinite(days) || days <= 0) {
        throw inputError("days must be a positive number or 'all'");
      }
      options.days = days;
    }
  }

  return options;
};

// GET /feed - Default feed (friends feed if non-empty, otherwise recommended)
router.get("/", async (req, res) => {
  const user = req.session.user;
  let currentUserId;
  let options;
  try {
    currentUserId = validateObjectId(user._id, "userId");
    options = parseFeedOptions(req.query);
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
    const friendsJourneys = await getFriendsFeed(currentUserId, {
      limit: options.limit,
      skip: options.skip,
    });

    if (friendsJourneys.length > 0) {
      if (wantsJson(req)) {
        return res.status(200).json({
          feedType: "friends",
          count: friendsJourneys.length,
          journeys: friendsJourneys,
        });
      }

      return res.render("feed", {
        title: "Friends Feed",
        isAuthenticated: true,
        displayPreferences: user.displayPreferences,
        feedType: "friends",
        journeys: friendsJourneys,
      });
    }

    const recommendedJourneys = await getRecommendedFeed(
      currentUserId,
      options
    );

    if (wantsJson(req)) {
      return res.status(200).json({
        feedType: "recommended",
        count: recommendedJourneys.length,
        journeys: recommendedJourneys,
      });
    }

    return res.render("feed", {
      title: "Recommended Feed",
      isAuthenticated: true,
      displayPreferences: user.displayPreferences,
      feedType: "recommended",
      journeys: recommendedJourneys,
    });
  } catch (e) {
    if (e.isInputError) {
      if (wantsJson(req)) {
        return res.status(400).json({ error: e.message });
      }
      return res.status(400).render("error", {
        title: "Error",
        num: "400",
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

// GET /feed/recommended - Recommended journeys from unfollowed users ranked by likes
router.get("/recommended", async (req, res) => {
  const user = req.session.user;
  let currentUserId;
  let options;
  try {
    currentUserId = validateObjectId(user._id, "userId");
    options = parseFeedOptions(req.query);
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
    const journeys = await getRecommendedFeed(currentUserId, options);

    if (wantsJson(req)) {
      return res.status(200).json({
        feedType: "recommended",
        count: journeys.length,
        journeys,
      });
    }

    return res.render("feed", {
      title: "Recommended Feed",
      isAuthenticated: true,
      displayPreferences: user.displayPreferences,
      feedType: "recommended",
      journeys,
    });
  } catch (e) {
    if (e.isInputError) {
      if (wantsJson(req)) {
        return res.status(400).json({ error: e.message });
      }
      return res.status(400).render("error", {
        title: "Error",
        num: "400",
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

// GET /feed/friends - Journeys from mutual followers
router.get("/friends", async (req, res) => {
  const user = req.session.user;
  let currentUserId;
  let options;
  try {
    currentUserId = validateObjectId(user._id, "userId");
    options = parseFeedOptions(req.query);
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
    const journeys = await getFriendsFeed(currentUserId, {
      limit: options.limit,
      skip: options.skip,
    });

    if (wantsJson(req)) {
      return res.status(200).json({
        feedType: "friends",
        count: journeys.length,
        journeys,
      });
    }

    return res.render("feed", {
      title: "Friends Feed",
      isAuthenticated: true,
      displayPreferences: user.displayPreferences,
      feedType: "friends",
      journeys,
    });
  } catch (e) {
    if (e.isInputError) {
      if (wantsJson(req)) {
        return res.status(400).json({ error: e.message });
      }
      return res.status(400).render("error", {
        title: "Error",
        num: "400",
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

// GET /feed/following - Journeys from all users the signed-in user follows
router.get("/following", async (req, res) => {
  const user = req.session.user;
  let currentUserId;
  let options;
  try {
    currentUserId = validateObjectId(user._id, "userId");
    options = parseFeedOptions(req.query);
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
    const journeys = await getFollowingFeed(currentUserId, {
      limit: options.limit,
      skip: options.skip,
    });

    if (wantsJson(req)) {
      return res.status(200).json({
        feedType: "following",
        count: journeys.length,
        journeys,
      });
    }

    return res.render("feed", {
      title: "Following Feed",
      isAuthenticated: true,
      displayPreferences: user.displayPreferences,
      feedType: "following",
      journeys,
    });
  } catch (e) {
    if (e.isInputError) {
      if (wantsJson(req)) {
        return res.status(400).json({ error: e.message });
      }
      return res.status(400).render("error", {
        title: "Error",
        num: "400",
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

router.get("/search", async (req, res) => {
  // keep only plain strings from the URL
  const text = (key) =>
    typeof req.query[key] === "string" ? req.query[key].trim() : "";

  try {
    const { limit, skip } = parseFeedOptions({
      limit: req.query.limit,
      skip: req.query.skip,
    });
    const startDate = text("startDate");
    const endDate = text("endDate");
    const journeys = await searchJourneys({
      query: text("query"),
      location: text("location"),
      hashtags: text("hashtags").split(/[\s,]+/).filter((t) => t.replace(/#/g, "")),
      startDate: startDate && `${startDate}T00:00:00`,
      endDate: endDate && `${endDate}T23:59:59.999`,
      minLikes: text("minLikes"),
      sortBy: text("sortBy"),
      limit,
      skip,
    });
    return res.status(200).json({ journeys });
  } catch (e) {
    return res.status(e.isInputError ? 400 : 500).json({
      error: e.isInputError ? e.message : "Internal server error",
    });
  }
});

export default router;