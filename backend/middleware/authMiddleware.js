import jwt from "jsonwebtoken";

export const protect = (req,res,next) => {
    try {
        const authHeader = req.headers.authorization;

        //Checks whether the token exists
        if (!authHeader || !authHeader.startsWith("Bearer")){
            return res.status(401).json({
                message:"Authentication Required"
            });
        }

        //Extract the token
        const token = authHeader.split(" ")[1];

        //Verify the token
        const decoded = jwt.verify(
            token,process.env.JWT_SECRET
        );

        //Store the userId in the request
        req.userId = decoded.id;

        //Continue to the next middleware or route
        next();
    } catch(error) {
        return res.status(401).json({
            message:"Invalid or expired token"
        });
    }
};

