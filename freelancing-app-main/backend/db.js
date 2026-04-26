const mongoose = require("mongoose");

let dbReady = false;

mongoose.set("bufferCommands", false);
mongoose.set("bufferTimeoutMS", 0);

mongoose.connection.on("connected", function () {
    dbReady = true;
});
mongoose.connection.on("disconnected", function () {
    dbReady = false;
});
mongoose.connection.on("error", function () {
    dbReady = false;
});

async function connectDb() {
    if (!process.env.MONGO_URL) {
        dbReady = false;
        return;
    }
    try {
        await mongoose.connect(process.env.MONGO_URL, {
            serverSelectionTimeoutMS: 5000
        });
        dbReady = true;
    } catch (err) {
        dbReady = false;
    }
}

function isDbReady() {
    return dbReady === true && mongoose.connection.readyState === 1;
}

module.exports = {
    mongoose,
    connectDb,
    isDbReady
};

