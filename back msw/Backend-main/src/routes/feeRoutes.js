import { staff, allow } from "../utils/access.js";
import express from "express";
import { protect } from "../controllers/authController.js";
import { getFees, createFee, payFee } from "../controllers/feeController.js";

const router = express.Router();

router.use(protect);
router.route("/").get(getFees).post(staff, createFee);
router.patch("/:id/pay", allow("student"), payFee);

export default router;
