import express from "express"; 

import { signup,signin,logout} from "../controllers/authController.js";

const router = express.Router();

//SIGN_UP
router.post("/signup",signup);

//SIGN_IN
router.post("/signin",signin);

//LOGOUT
router.post("/logout",logout);

export default router;
