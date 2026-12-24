const SIZE = 192; // twice the largest size it is shown at

/** A small square JPEG from the middle of a photo. Drawing it again also drops what
 *  the camera wrote inside the file, such as where it was taken. */
export async function squarePhoto(file) {
  let image;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("That photo didn't open. Try a JPG or PNG.");
  }
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, SIZE, SIZE);
  g.imageSmoothingQuality = "high";
  // Faces sit a little above the middle of a tall photo.
  g.drawImage(image, (image.width - side) / 2, (image.height - side) * 0.35, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.86);
}
