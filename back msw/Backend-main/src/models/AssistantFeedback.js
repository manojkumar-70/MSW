import mongoose from "mongoose";

const assistantFeedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      default: null,
    },
    userRole: {
      type: String,
      default: "guest",
      trim: true,
    },
    query: {
      type: String,
      required: [true, "Query is required"],
      trim: true,
      maxlength: 2000,
    },
    response: {
      type: String,
      required: [true, "Response is required"],
      trim: true,
      maxlength: 8000,
    },
    rating: {
      type: String,
      enum: ["up", "down"],
      required: true,
    },
    comment: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    source: {
      type: String,
      default: "assistant",
      trim: true,
    },
  },
  { timestamps: true }
);

const AssistantFeedback = mongoose.model("AssistantFeedback", assistantFeedbackSchema);
export default AssistantFeedback;
