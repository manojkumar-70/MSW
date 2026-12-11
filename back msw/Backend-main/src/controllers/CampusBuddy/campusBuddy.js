import catchAsync from "../../utils/catchAsync.js";
import campusBuddy from "../../services/campusBuddy.js";

const handleUserQuery = catchAsync(async (req, res, next) => {
  const userInput = req.body.query ?? req.body.question ?? "";
  const response = await campusBuddy.generateResponse(userInput);
  res.status(200).json({
    status: "success",
    answer: response,
    data: {
      output: response,
    },
  });
});

export default handleUserQuery;