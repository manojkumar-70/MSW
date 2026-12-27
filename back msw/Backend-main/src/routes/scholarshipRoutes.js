import { allow } from "../utils/access.js";
import express from "express";
import { protect } from "../controllers/authController.js";
import {
  getAllScholarships,
  createScholarship,
  updateScholarshipStatus,
  deleteScholarship,
} from "../controllers/scholarshipController.js";

const router = express.Router();

router.use(protect);
const manage = allow("admin", "director", "hod");
router.route("/").get(getAllScholarships).post(manage, createScholarship);
router.route("/:id").patch(manage, updateScholarshipStatus).delete(manage, deleteScholarship);

export default router;
