import { admin, staff, ownOrStaff } from "../../utils/access.js";
import { Router } from "express";
import {
  createOrUpdateStudentProfile,
  getStudentProfileById,
  getAllStudents,
  deleteStudentProfileById,
} from "../../controllers/Student/studentController.js";

const router = Router();

// Get all students
router.get("/", staff, getAllStudents);

// Create or update student profile
router.post("/profile", (req, res, next) => {
  if (req.body.userId === String(req.user._id)) return next();
  return admin(req, res, next);
}, createOrUpdateStudentProfile);

// Get a student profile by ID
router.get("/profile/:id", ownOrStaff, getStudentProfileById);

// Delete a student profile by ID
router.delete("/profile/:id", admin, deleteStudentProfileById);

export default router;
