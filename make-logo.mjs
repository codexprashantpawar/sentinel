import sharp from "sharp";

const { data, info } = await sharp("public/logo.jpeg")
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

for (let i = 0; i < data.length; i += 4) {
  if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) data[i + 3] = 0;
}

await sharp(data, { raw: info }).png().toFile("public/logo.png");
console.log("saved public/logo.png");