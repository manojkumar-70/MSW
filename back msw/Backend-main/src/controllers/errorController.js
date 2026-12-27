import AppError from "../utils/appError.js";
import logger from "../utils/logger.js";

const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}.`;
  return new AppError(message, 400);
};

const handleValidationErrorDB = (err) => {
  const errors = Object.values(err.errors).map((el) => el.message);
  const message = `Invalid Input Data ${errors.join(". ")}`;
  return new AppError(message, 400);
};

const handleDuplicateFieldsDB = () => {
  const message = "A record with these details already exists.";
  return new AppError(message, 400);
};

const handleJWTError = () =>
  new AppError("Invalid Token, Please log in again", 401);

const handleJWTExpiredError = () =>
  new AppError("Your token has expired!, Please log in again.", 401);
const handleUnauthorizedError = () =>
  new AppError("Unauthorized access. Insufficient permissions.", 403);

const sendErrorDev = (err, res) => {
  logger.error(`ERROR 💥  ${err}`);
  res.status(err.statusCode).json({
    status: err.status,
    message: err.message,
    error: err,
    stack: err.stack,
  });
};

const sendErrorProd = (err, res) => {
  //Operation,trusted error : send message to client

  if (err.isOperational) {
    res.status(err.statusCode).json({
      status: err.status,
      message: err.message,
    });

    //Programming error or other unknown error : don't leak error details
  } else {
    //1) Log error
    console.error("PROD ERROR:", err);
    logger.error(`ERROR 💥  ${err}`);

    //2) Send generic message
    res.status(500).json({
      status: "error",
      message: "Something went very wrong",
    });
  }
};

export default (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || "error";

  if (err.name === "TokenExpiredError") err = handleJWTExpiredError();
  if (err.name === "JsonWebTokenError") err = handleJWTError();
  if (process.env.NODE_ENV === "development") {
    sendErrorDev(err, res);
  } else {
    let error = { ...err };
    error.message = err.message;

    if (err.name === "CastError") error = handleCastErrorDB(error);
    if (err.code === 11000) error = handleDuplicateFieldsDB(error);
    if (err.name === "ValidationError") error = handleValidationErrorDB(error);
    if (err.name === "UnauthorizedError") error = handleUnauthorizedError();

    sendErrorProd(error, res);
  }
};
