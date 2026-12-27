import { Router } from "express";
import { admin, allow, ownOrStaff } from "../../utils/access.js";
import {
  createComplaint, editComplaint, resolveComplaint, listComplaints,
  getComplaintByUserId, deleteComplaintByUserId,
} from "../../controllers/Complain/ComplaintController.js";

const router = Router();
router.get("/:userId", ownOrStaff, getComplaintByUserId);
router.get("/", listComplaints);
router.post("/", createComplaint);
router.put("/:id", editComplaint);
router.patch("/:id/resolve", allow("admin", "faculty"), resolveComplaint);
router.delete("/:userId", admin, deleteComplaintByUserId);
export default router;
