const jwt = require("jsonwebtoken");

function userMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader) {
            return res.status(401).json({
             message: "No token provided"
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "Server misconfigured: JWT_SECRET is missing"
            });
        }

        const parts = authHeader.split(" ");
        if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
            return res.status(401).json({
                message: "Invalid authorization header. Expected: Bearer <token>"
            });
        }

        const jwtToken = parts[1];

        const decodedValue = jwt.verify(jwtToken, process.env.JWT_SECRET);
        req.user = decodedValue;

        next();

    } catch (err) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
}

module.exports = userMiddleware;