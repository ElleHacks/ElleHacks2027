const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const INITIAL_USER_ID = 27000;
const LAST_USER_ID = 27999;
const ATTENDANCE_FIELDS = [
    "initialCheckIn",
    "swag",
    "d2Breakfast",
    "d2Lunch",
    "d2Dinner",
    "d3Breakfast",
    "workshop1",
    "workshop2",
    "workshop3",
    "workshop4"
];

let applicationIndexPromise;

const getCollections = () => {
    const database = mongoose.connection.useDb(process.env.MONGODB_DB || "ellehacks", { useCache: true });
    return {
        attendees: database.collection("attendees"),
        counters: database.collection("qrcounters")
    };
};

const ensureApplicationIndex = async (attendees) => {
    if (!applicationIndexPromise) {
        applicationIndexPromise = (async () => {
            let indexes;
            try {
                indexes = await attendees.indexes();
            } catch (error) {
                if (error.code !== 26 && error.codeName !== "NamespaceNotFound") throw error;
                indexes = [];
            }

            const applicationIndex = indexes.find(
                (index) => index.key?.applicationId === 1 && Object.keys(index.key).length === 1
            );
            if (applicationIndex) {
                if (!applicationIndex.unique) {
                    throw new Error("The existing applicationId index is not unique.");
                }
                return applicationIndex.name;
            }

            const nameConflict = indexes.find((index) => index.name === "applicationId_1");
            if (nameConflict) {
                throw new Error("The existing applicationId_1 index uses a different key.");
            }

            return attendees.createIndex(
                { applicationId: 1 },
                { unique: true, sparse: true }
            );
        })()
            .catch((error) => {
                applicationIndexPromise = null;
                throw error;
            });
    }
    return applicationIndexPromise;
};

const updatedDocument = (result) =>
    result && "value" in result ? result.value : result;

const ensureAttendee = async (application, applicant) => {
    const { attendees, counters } = getCollections();
    await ensureApplicationIndex(attendees);

    const applicationId = application._id.toString();
    const existing = await attendees.findOne({ applicationId });
    if (existing) return existing;

    await counters.updateOne(
        { _id: "attendees" },
        { $max: { seq: INITIAL_USER_ID } },
        { upsert: true }
    );
    const counterResult = await counters.findOneAndUpdate(
        { _id: "attendees", seq: { $lt: LAST_USER_ID } },
        { $inc: { seq: 1 } },
        { returnDocument: "after" }
    );
    const counter = updatedDocument(counterResult);
    if (!counter || !Number.isInteger(counter.seq)) {
        throw new Error("No 27xxx attendee IDs remain in qrcounters.");
    }

    const userId = counter.seq;
    const attendee = {
        applicationId,
        userId,
        uuid: randomUUID(),
        qrCodeId: String(userId),
        userType: "Hacker",
        firstName: application.firstName || applicant.firstName || "",
        lastName: application.lastName || applicant.lastName || "",
        preferredFirstName: application.preferredFirstName || "",
        pronouns: application.pronouns || "",
        email: application.email || applicant.email || "",
        shirtSize: application.tshirtSize || "",
        dietaryRestrictions: application.dietaryRestrictions || [],
        otherDietary: application.otherDietary || "",
        overnightAccommodation: application.overnightAccommodation === "Yes",
        attendance: Object.fromEntries(ATTENDANCE_FIELDS.map((field) => [field, false])),
        createdAt: new Date()
    };

    try {
        await attendees.insertOne(attendee);
        return attendee;
    } catch (error) {
        if (error.code === 11000) {
            const created = await attendees.findOne({ applicationId });
            if (created) return created;
        }
        throw error;
    }
};

module.exports = { ensureAttendee };
