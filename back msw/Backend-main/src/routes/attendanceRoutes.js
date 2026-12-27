import catchAsync from "../utils/catchAsync.js";
import { staff, ownOrStaff } from "../utils/access.js";
import { Router } from "express";
import {
  submitAttendanceData,
  deleteAllAttendance,
  getAttendanceById,
} from "../controllers/Student/attendanceController.js";

const router = Router();

router.route("/:userId").post(staff, submitAttendanceData).delete(staff, deleteAllAttendance);

router.get("/:id", ownOrStaff, catchAsync(getAttendanceById));

export default router;
