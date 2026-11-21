import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { issueOtp, canResend } from "../utils/otp.js";

//Generate JWT token
const generateToken = (userId) => {
    return jwt.sign(
        {id:userId},
        process.env.JWT_SECRET,
        {expiresIn:
        process.env.JWT_EXPIRES_IN ||
        "1d"}
    );
};

//SIGN_IN
export const signup = async(req,res) => {
    try {
        const { name,email,phone,password,role } = req.body;
        //check required fields
        if(!name || !email || !password) {
            return res.status(400).json({
                message:"Name,email and password are required",
            });
        }

        //check password length
        if (password.length < 8) {
            return res.status(400).json({
                message:"Password must contain atleast 8 characters"
            });
        }

        //Set default role
        const selectedRole = role || "jobseeker";

        //Validate Role
        if(!["jobseeker","business"].includes(selectedRole)){
            return res.status(400).json({
                message:"Invalid role",
            });
        }

        //convert email to lowercase
        const normalizedEmail = email.trim().toLowerCase();

        //Check whether the email already exists
        const existingUser = await User.findOne({
            email : normalizedEmail,
        });

        if(existingUser){
            return res.status(409).json({
                message:"Email is already registered",
            });
        }
    
        //Hash the password
        const passwordHash = await bcrypt.hash(password, 12);

        //Create a new user
        const user = await User.create({
            name : name.trim(),
            email : normalizedEmail,
            phone : phone?.trim() || undefined,
            passwordHash,
            role : selectedRole,
            isVerified : false,
        });

        //Email a 6-digit verification code. If email sending fails the account still exists,and the user can press "Resend code" on the verify page.        
         try {             
            await issueOtp(user, "verify");
        } catch (mailError) {             
            console.error("Could not send verification email:", mailError.message);         
        }

        //Send safe user details
        return res.status(201).json({
            message:"Registration successfull.Check your email for a verification code.",
            needsVerification:true,
            user:{
                id : user.id,
                name : user.name,
                email : user.email,
                phone : user.phone,
                role : user.role,
                isVerified : user.isVerified,
            },
        });
}catch(error) {
    console.error("Signup error:",error);
     // Handle duplicate email or phone
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email or phone number is already registered",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Server error during registration",
    });
  }
};

//SIGN_IN
export const signin = async (req,res) => {
    try{
        const{email,password}=req.body;

        //check required fields
        if(!email || !password){
            return res.status(400).json({
                message : "Email and password are required",
            });
        }

        //Find the user and retrieve the password hash
        const user = await User.findOne({
            email:email.trim().toLowerCase(),
        }).select("+passwordHash"); 

        if(!user){
            return res.status(401).json({
                message:"Invalid email or password",
            });
        }

        //Compare the entered password with stored hash
        const issPasswordCorrect = await bcrypt.compare(
            password,user.passwordHash
        );

        if(!issPasswordCorrect){
            return res.status(401).json({
                message:"Invalid email or password",
            });
        }
 
        // Suspended accounts cannot sign in
        if (user.isSuspended) {
            return res.status(403).json({
                message: "Your account has been suspended. Please contact support.",
                suspended: true,
            });
        }

        // Block sign in until the email is verified (sent after the password check, so unverified status is never revealed to someone without the password)     
        if (!user.isVerified) {       
            try {
                if (canResend(user)) await issueOtp(user, "verify");       
            } catch (mailError) {         
                console.error("Could not send verification email:", mailError.message); }       
                      return res.status(403).json({        
                         message: "Please verify your email to continue.",         
                         needsVerification: true,         
                         email: user.email,       
                        });
    }

    // Generate JWT
    const token = generateToken(user._id);

    return res.status(200).json({
      message: "Sign in successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error("Signin error:", error);

    return res.status(500).json({
      message: "Server error during sign in",
    });
  }
};

// LOGOUT
export const logout = async (req, res) => {
  return res.status(200).json({
    message: "Logout successful",
  });
};
