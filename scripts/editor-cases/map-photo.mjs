import {PNG} from "pngjs";

// Synthetic screenshot with a divided island and a disconnected islet.
// The test never needs the user's photograph, EXIF or account.
export function mapPhoto() {
  const w = 360,
    h = 350,
    img = new PNG({width: w, height: h});
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const map = x >= 6 && x < 354 && y >= 38 && y < 318;
      const island = (x - 166) ** 2 / 139 ** 2 + (y - 170) ** 2 / 113 ** 2 < 1;
      const little = (x - 310) ** 2 + (y - 261) ** 2 < 16 ** 2;
      const border = 169 + 23 * Math.sin(y / 19);
      const label = (Math.abs(x - 84) < 17 || Math.abs(x - 232) < 17) && y > 155 && y < 172 && x % 7 < 3;
      const color = !map
        ? y > 8 && y < 22 && x > 16 && x < 305 && x % 12 < 6
          ? [32, 32, 32]
          : [255, 255, 255]
        : !island && !little
          ? [118, 206, 239]
          : label || Math.abs(x - border) < 2
            ? [255, 255, 255]
            : x < border || little
              ? [33, 63, 171]
              : [196, 49, 43];
      img.data.set([...color, 255], (y * w + x) * 4);
    }
  return {name: "가상-영토.png", mimeType: "image/png", buffer: PNG.sync.write(img)};
}
