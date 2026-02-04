export const getCroppedImageBlob = async (
  imageSrc: string,
  croppedAreaPixels: any
): Promise<Blob> => {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((res) => (image.onload = res));

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  const size = Math.min(
    croppedAreaPixels.width,
    croppedAreaPixels.height
  );

  canvas.width = size;
  canvas.height = size;

  ctx.drawImage(
    image,
    croppedAreaPixels.x,
    croppedAreaPixels.y,
    size,
    size,
    0,
    0,
    size,
    size
  );

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob!),
      "image/jpeg",
      0.9
    );
  });
};
