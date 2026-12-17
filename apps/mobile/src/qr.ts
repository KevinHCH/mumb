import QRCode from "qrcode";

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Renders a crisp vector SVG QR code into `container` using DOM APIs (no innerHTML).
 */
export function renderQrSvg(container: HTMLElement, text: string, quietZone = 2): SVGSVGElement {
  const qr = QRCode.create(text, { errorCorrectionLevel: "L" });
  const size = qr.modules.size;
  const total = size + quietZone * 2;

  const pathParts: string[] = [];
  for (let row = 0; row < size; row++) {
    let runStart = -1;
    for (let col = 0; col <= size; col++) {
      const dark = col < size && Boolean(qr.modules.get(row, col));
      if (dark && runStart === -1) {
        runStart = col;
      } else if (!dark && runStart !== -1) {
        const len = col - runStart;
        pathParts.push(`M${runStart + quietZone} ${row + quietZone}h${len}v1h-${len}z`);
        runStart = -1;
      }
    }
  }

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${total} ${total}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "QR code");
  svg.setAttribute("shape-rendering", "crispEdges");

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", String(total));
  bg.setAttribute("height", String(total));
  bg.setAttribute("fill", "#ffffff");

  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pathParts.join(""));
  path.setAttribute("fill", "#1a1a1a");

  svg.append(bg, path);
  container.replaceChildren(svg);
  return svg;
}
