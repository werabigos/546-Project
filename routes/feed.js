import { Router } from "express";
import {
  getRecommendedFeed,
  getFriendsFeed,
  getFollowingFeed,
} from "../data/feed.js";
import { validateObjectId, inputError } from "../utils/helpers.js";
import { requireAuthentication } from "../middleware.js";

const router = Router();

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

// GET /feed, the default friends feed if signed in, otherwise it will be recommended
router.get("/", async (req, res) => {
  const user = req.session.user;
  const isAuthenticated = Boolean(user);

  let options;
  try {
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
    if (isAuthenticated) {
      const currentUserId = validateObjectId(user._id, "userId");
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

        return res.render("home", {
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

      return res.render("home", {
        title: "Recommended Feed",
        isAuthenticated: true,
        displayPreferences: user.displayPreferences,
        feedType: "recommended",
        journeys: recommendedJourneys,
      });
    }

    const recommendedJourneys = await getRecommendedFeed(null, options);

    if (wantsJson(req)) {
      return res.status(200).json({
        feedType: "recommended",
        count: recommendedJourneys.length,
        journeys: recommendedJourneys,
      });
    }

    return res.render("home", {
      title: "Recommended Feed",
      isAuthenticated: false,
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

// GET /feed/recommended, the recommend journeys from unfollowed users ranked by likes
router.get("/recommended", async (req, res) => {
  const user = req.session.user;
  const isAuthenticated = Boolean(user);

  let options;
  try {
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
    const currentUserId = isAuthenticated
      ? validateObjectId(user._id, "userId")
      : null;
    const journeys = await getRecommendedFeed(currentUserId, options);

    if (wantsJson(req)) {
      return res.status(200).json({
        feedType: "recommended",
        count: journeys.length,
        journeys,
      });
    }

    return res.render("home", {
      title: "Recommended Feed",
      isAuthenticated,
      ...(isAuthenticated && { displayPreferences: user.displayPreferences }),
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

// GET /feed/friends, the journey from mutual followers
router.get("/friends", requireAuthentication, async (req, res) => {
  let currentUserId;
  let options;
  try {
    currentUserId = validateObjectId(req.session.user._id, "userId");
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

    return res.render("home", {
      title: "Friends Feed",
      isAuthenticated: true,
      displayPreferences: req.session.user.displayPreferences,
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

// GET /feed/following, journeys from all users the signed-in user follows
router.get("/following", requireAuthentication, async (req, res) => {
  let currentUserId;
  let options;
  try {
    currentUserId = validateObjectId(req.session.user._id, "userId");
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

    return res.render("home", {
      title: "Following Feed",
      isAuthenticated: true,
      displayPreferences: req.session.user.displayPreferences,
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

export default router;