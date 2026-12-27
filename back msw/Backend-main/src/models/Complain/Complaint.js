import mongoose from "mongoose";
const { model } = mongoose;

const ComplaintSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      required: false,
    },
    category: { type: String, default: "Other", maxlength: 80 },
    status: { type: String, enum: ["Open", "Resolved"], default: "Open" },
    complaintSubject: { type: String },
    complaintDescription: { type: String },
    complaintSeverity: { type: String },
    additionalComments: { type: String },
  },
  { timestamps: true }
);

const Complaint = model("Complaint", ComplaintSchema);

export default Complaint;
