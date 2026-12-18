import * as THREE from "three";

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Faint fibre and speckle for thermal paper. */
export function paperGrain() {
  const tex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#f7f7f2";
    ctx.fillRect(0, 0, 256, 256);
    const img = ctx.getImageData(0, 0, 256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 7;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n - 0.6;
    }
    ctx.putImageData(img, 0, 0);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** The paper roll seen through the lid window: faint wound layers that scroll as it turns. */
export function rollStripes() {
  const tex = canvasTexture(64, 256, (ctx) => {
    ctx.fillStyle = "#eeeee8";
    ctx.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 8 + Math.random() * 10) {
      ctx.fillStyle = `rgba(0,0,0,${0.03 + Math.random() * 0.05})`;
      ctx.fillRect(0, y, 64, 1 + Math.random() * 1.5);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Cylinder shading across the roll, darker at the edges where it curves away. */
export function rollShade() {
  return canvasTexture(8, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "rgba(10,10,12,0.95)");
    g.addColorStop(0.16, "rgba(10,10,12,0.55)");
    g.addColorStop(0.42, "rgba(10,10,12,0.08)");
    g.addColorStop(0.55, "rgba(10,10,12,0.05)");
    g.addColorStop(0.84, "rgba(10,10,12,0.55)");
    g.addColorStop(1, "rgba(10,10,12,0.95)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 256);
  });
}

/** Debossed wordmark on the printer's front deck. */
export function wordmark() {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-schibsted").trim() || "sans-serif";
  return canvasTexture(512, 160, (ctx) => {
    ctx.clearRect(0, 0, 512, 160);
    ctx.font = `600 104px ${family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // A dark lower-right edge and a light upper-left edge read as a shallow emboss.
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillText("payup", 259, 84);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillText("payup", 254, 78);
    ctx.fillStyle = "rgba(70,72,78,1)";
    ctx.fillText("payup", 256, 80);
  });
}

/** Soft round glow for the status LED. */
export function glow() {
  return canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
}
