const jwt = require("jsonwebtoken");

const protect = (req, res, next) => {
    let token;

    try{
        if(
            req.headers.authorization &&
            req.headers.authorization.startsWith("Bearer ")
        ) {
            token = req.headers.authorization.split(" ")[1];

            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            req.user = {
                id: decoded.id,
            };
            return next();
        }

        return res.status(401).json({
            message: "Not authorized. No token provided.",
        });
    } catch (error) {
        return res.status(401).json({
            message: "Not authorized. Invalid token.",
        });
    }
};

module.exports = protect;