import {dbConnection, closeConnection} from "../config/mongoConnection.js";
import {createUser, getUserByUsername} from "../data/users.js";
import {createJourney, likeJourney} from "../data/journeys.js";
import {addMapPoints} from "../data/mapPoints.js";
import {addPhoto} from "../data/photos.js";
import {addComment} from "../data/comments.js";
import {followUser, setJourneyTaggedFriends} from "../data/follows.js";

const data = [
    // user 1
    {
        username: "patrickhill",
        journey: [
            "Hoboken",
            "somewhere in New york",
            "Racing home to stop a flooding basement",
            ["Flood", "noahsark"]
        ],
        stops: [
            {
                coords: [40.743168,-74.026592],
                time: "2026-11-11T19:00",
                text: "An alert of flooding at home!",
                photos: [["stevens.jpg", "Daily lecture"]]
            },
            {
                coords: [40.742156,-74.029686],
                time: "2026-11-11T19:30",
                text: "Stopping by 7/11 for a snack! Mmm",
                photos: [["snack1.jpg", "pickles!"], ["snack2.jpg", "can't do without these"]]
            },
            {
                coords: [40.929233,-73.900208],
                time: "2026-11-11T23:30",
                text: "Finally home after traffic",
                photos: [
                    ["yonkers.jpg", "My humble abode in yonkers new york"],
                    ["fixing.jpg", "Time to put a stop to the flooding"]
                ]
            }
        ]
    },
    // user 2
    {
        username: "evil_patrickhill",
        journey: [
            "Yonkers",
            "Bermuda triangle",
            "Haunting people's basements!",
            ["fun", "freespirited", "sinister"]
        ],
        stops: [
            {
                coords: [40.929233,-73.900208],
                time: "2026-11-11T23:00",
                text: "Up to something",
                photos: [["yonkers.jpg", "Who's house is this?"]]
            },
            {
                coords: [27.796566,-71.015625],
                time: "2026-11-12T00:00",
                text: "I am an evil water spirit from the deep sea lol",
                photos: [['bermuda.jpg', 'home sweet home']]
            }
        ]
    }
];

const db = await dbConnection();
// DELETES EVERYTHING BE CAREFUL!!!
await db.dropDatabase(); 
const success = [];

try {
    for (const d of data) {
        await createUser(d.username, "PHill123!");
        const userId = (await getUserByUsername(d.username))._id.toString();
        const journeyId = (await createJourney(userId, ...d.journey))._id.toString();

        for (const stop of d.stops) {
            const mapPoint = await addMapPoints(journeyId, stop.coords, stop.text, stop.time);
            for (const [file, caption] of stop.photos) {
                await addPhoto(journeyId, mapPoint._id.toString(), `/public/seed/${file}`, stop.time, caption);
            }
        }
        success.push({userId, journeyId});
    }
    const [pHill,eHill] = success;
    // patrick hill and evil patrick hill are friends
    await followUser(pHill.userId, eHill.userId);
    await followUser(eHill.userId, pHill.userId);
    await setJourneyTaggedFriends(pHill.userId, pHill.journeyId, [eHill.userId]);

    // evil patrick hill likes patrick hill's journey
    await likeJourney(eHill.userId, pHill.journeyId);
    await addComment(pHill.journeyId, eHill.userId, "That house looks floodable!");

    console.log("seeding complete! use password PHill123! for everyone");
} finally {
    await closeConnection();
}