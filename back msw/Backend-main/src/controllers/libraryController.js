import { literalSearch } from "../utils/catalog.js";
import Book from "../models/Book.js";
import BookIssue from "../models/BookIssue.js";
import catchAsync from "../utils/catchAsync.js";
import AppError from "../utils/appError.js";

export const getAllBooks = catchAsync(async (req, res) => {
  const { search, category } = req.query;
  const filter = {};
  if (category && category !== "All") filter.category = category;
  if (search) {
    filter.$or = [
      { title: { $regex: literalSearch(search), $options: "i" } },
      { author: { $regex: literalSearch(search), $options: "i" } },
      { isbn: { $regex: literalSearch(search), $options: "i" } },
    ];
  }
  const books = await Book.find(filter).sort({ createdAt: -1 });
  res.status(200).json({ status: "success", results: books.length, data: { books } });
});

export const createBook = catchAsync(async (req, res, next) => {
  const { title, author, isbn, category, totalCopies } = req.body;
  if (!title || !author) return next(new AppError("Title and author are required", 400));
  const copies = Number(totalCopies ?? 1);
  if (!Number.isSafeInteger(copies) || copies < 1) {
    return next(new AppError("Copies must be a positive whole number", 400));
  }
  const book = await Book.create({
    title,
    author,
    isbn,
    category: category || "Social Work",
    totalCopies: copies,
    availableCopies: copies,
  });
  res.status(201).json({ status: "success", data: { book } });
});

export const getIssuedBooks = catchAsync(async (req, res) => {
  const issues = await BookIssue.find().populate("book", "title author").sort({ createdAt: -1 });
  res.status(200).json({ status: "success", results: issues.length, data: { issues } });
});

export const issueBook = catchAsync(async (req, res, next) => {
  const { bookId, studentName, studentEmail, dueDate } = req.body;
  if (!bookId || !studentName || !studentEmail || !dueDate) {
    return next(new AppError("Book, student details, and due date are required", 400));
  }
  const issue = new BookIssue({ book: bookId, studentName, studentEmail, dueDate });
  await issue.validate();
  const book = await Book.findOneAndUpdate(
    { _id: bookId, availableCopies: { $gt: 0 } }, { $inc: { availableCopies: -1 } }
  );
  if (!book) return next(new AppError("No copies available", 409));
  try {
    await issue.save();
  } catch (error) {
    await Book.updateOne({ _id: bookId }, { $inc: { availableCopies: 1 } });
    throw error;
  }
  res.status(201).json({ status: "success", data: { issue } });
});

export const returnBook = catchAsync(async (req, res, next) => {
  const issue = await BookIssue.findOneAndUpdate(
    { _id: req.params.id, status: "Issued" },
    { status: "Returned", returnDate: new Date() }, { new: true }
  );
  if (!issue) return next(new AppError("No outstanding issue found", 409));
  try {
    const book = await Book.findOneAndUpdate(
      { _id: issue.book, $expr: { $lt: ["$availableCopies", "$totalCopies"] } },
      { $inc: { availableCopies: 1 } }
    );
    if (!book) throw new AppError("Check this book’s inventory before returning it", 409);
  } catch (error) {
    await BookIssue.updateOne({ _id: issue._id }, { status: "Issued", returnDate: null });
    throw error;
  }
  res.status(200).json({ status: "success", data: { issue } });
});
