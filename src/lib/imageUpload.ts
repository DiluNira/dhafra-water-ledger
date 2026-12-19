export interface CompressedImagePayload {
  imageBase64: string;
  dataUrl: string;
  mimeType: "image/jpeg";
  sizeKb: number;
  width: number;
  height: number;
}

/**
 * Compresses a browser File/Blob image client-side via <canvas> to a JPEG
 * (max width 1024px, quality 0.78) so uploads stay well below the 1.2 MB Vision cap.
 */
export async function compressImageForVision(
  file: File,
  maxWidth = 1024,
  quality = 0.78
): Promise<CompressedImagePayload> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode selected image."));
      el.src = objectUrl;
    });

    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const commaIdx = dataUrl.indexOf("base64,");
    const imageBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 7) : dataUrl;
    const approxBytes = Math.floor((imageBase64.length * 3) / 4);

    return {
      imageBase64,
      dataUrl,
      mimeType: "image/jpeg",
      sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
