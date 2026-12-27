import { staff, ownOrStaff } from "../utils/access.js";
import express from "express";
import { protect } from "../controllers/authController.js";
import {
  getStudentsForAttendance,
  saveClassAttendance,
  getAttendanceHistory,
  getStudentClassAttendance,
} from "../controllers/classAttendanceController.js";

const router = express.Router();

router.use(protect);
router.get("/students", staff, getStudentsForAttendance);
router.get("/student/:studentId", ownOrStaff, getStudentClassAttendance);
router.route("/").get(staff, getAttendanceHistory).post(staff, saveClassAttendance);

export default router;
