import { staff } from "../utils/access.js";
import { Router } from "express";
import {
  createNotification,
  getNotifications,
  markAllRead,
} from "../controllers/notificationController.js";

const router = Router();

router.patch("/read", markAllRead);
router.post("/", staff, createNotification).get("/:userId", getNotifications);

export default router;
