const MAX_IMAGE_RAW_BYTES = 25 * 1024 * 1024; // 25 MB raw before compression
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB for PDFs
const MAX_IMAGE_DIMENSION = 1400;
const JPEG_QUALITY = 0.8;

const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i;
const PDF_EXTENSION = /\.pdf$/i;

export function isImageFile(file) {
  if (!file) return false;
  return (
    (typeof file.type === "string" && file.type.startsWith("image/")) ||
    IMAGE_EXTENSIONS.test(file.name || "")
  );
}

export function isPdfFile(file) {
  if (!file) return false;
  return file.type === "application/pdf" || PDF_EXTENSION.test(file.name || "");
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

/**
 * Resize and compress an image file via an offscreen canvas using an object URL
 * so mobile browsers do not allocate a massive intermediate Base64 string.
 */
function compressImageToDataUrl(file, maxDimension = MAX_IMAGE_DIMENSION, quality = JPEG_QUALITY) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { naturalWidth: width, naturalHeight: height } = img;
        if (!width || !height) {
          throw new Error("Invalid image dimensions.");
        }

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Canvas 2D context unavailable.");
        }

        // Fill white background before drawing in case source PNG has transparency
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        canvas.width = 0;
        canvas.height = 0;
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Unable to load the selected image. Please try a JPG or PNG photo."));
    };

    img.src = objectUrl;
  });
}

function normalizeJpegFilename(filename) {
  if (!filename) return `upload_${Date.now()}.jpg`;
  return filename.replace(/\.[^.]+$/, "") + ".jpg";
}

/**
 * Validates, compresses (if image), and prepares a `{ name, data }` object ready for upload.
 */
export async function prepareUploadFile(file, { imageOnly = false } = {}) {
  if (!file) {
    throw new Error("No file selected.");
  }

  if (isImageFile(file)) {
    if (file.size > MAX_IMAGE_RAW_BYTES) {
      throw new Error("Image file is too large (max 25 MB). Please choose a smaller image.");
    }
    const compressedDataUrl = await compressImageToDataUrl(file);
    return {
      name: normalizeJpegFilename(file.name),
      data: compressedDataUrl,
    };
  }

  if (!imageOnly && isPdfFile(file)) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error("PDF file is too large (max 10 MB). Please upload a smaller PDF.");
    }
    const dataUrl = await readAsDataUrl(file);
    return {
      name: file.name || `document_${Date.now()}.pdf`,
      data: dataUrl,
    };
  }

  throw new Error(
    imageOnly
      ? "Please select an image file (JPG, PNG, or WEBP)."
      : "Unsupported file format. Please select a JPG, PNG, or PDF file."
  );
}
