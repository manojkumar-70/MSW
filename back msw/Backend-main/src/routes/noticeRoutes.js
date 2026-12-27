import { staff } from "../utils/access.js";
import express from "express";
import { protect } from "../controllers/authController.js";
import {
  getAllNotices,
  createNotice,
  deleteNotice,
  updateNotice,
} from "../controllers/noticeController.js";

const router = express.Router();

router.use(protect);
router.route("/").get(getAllNotices).post(staff, createNotice);
router.route("/:id").patch(staff, updateNotice).delete(staff, deleteNotice);

export default router;
