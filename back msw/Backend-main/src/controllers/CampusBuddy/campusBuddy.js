import catchAsync from "../../utils/catchAsync.js";
import campusBuddy from "../../services/campusBuddy.js";

const handleUserQuery = catchAsync(async (req, res, next) => {
  const userInput = req.body.query ?? req.body.question ?? "";
  const threadId = req.user?._id ? String(req.user._id) : "default";
  const response = await campusBuddy.generateResponse(userInput, threadId, {
    user: req.user || null,
  });
  res.status(200).json({
    status: "success",
    answer: response,
    data: {
      output: response,
    },
  });
});

export default handleUserQuery;
