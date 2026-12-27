import { ownOrStaff } from "../../utils/access.js";
import express from "express";
import { getStudentProfile } from "../../controllers/Student/studentProfileController.js";

const router = express.Router();

router.get("/:userId", ownOrStaff, getStudentProfile);

export default router;
