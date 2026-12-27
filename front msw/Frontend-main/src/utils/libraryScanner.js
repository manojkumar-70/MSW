/**
 * Matches a scanned barcode/QR string against loaded library books.
 */
export function matchScannedBook(books = [], rawCode = "") {
  const code = String(rawCode || "").trim().toLowerCase();
  if (!code || !Array.isArray(books)) return null;
  const normalizedCode = code.replace(/[-\s]/g, "");

  return (
    books.find((b) => {
      const isbn = String(b?.isbn || "").trim().toLowerCase();
      const id = String(b?._id || "").trim().toLowerCase();
      return (
        isbn === code ||
        (normalizedCode && isbn.replace(/[-\s]/g, "") === normalizedCode) ||
        id === code
      );
    }) || null
  );
}

/**
 * Formats browser MediaDevices / camera errors into clear actionable guidance.
 */
export function formatCameraError(error, isSecureContext = true) {
  if (!isSecureContext) {
    return "Camera requires a secure HTTPS connection (or localhost). You can still upload a barcode/QR image or enter the ISBN below.";
  }

  const name = error?.name || "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Camera permission was denied. Allow camera access in your browser address bar settings, or upload a barcode image instead.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera was found on this device. Connect a camera or upload a barcode/QR image instead.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Your camera is busy in another app (Zoom, Teams, etc.). Close the other app or upload a barcode image instead.";
  }
  if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
    return "Selected camera does not support the requested mode. Try switching cameras or uploading a barcode image.";
  }
  return error?.message || "Unable to access camera on this browser. Try uploading a barcode/QR image or typing the ISBN.";
}
