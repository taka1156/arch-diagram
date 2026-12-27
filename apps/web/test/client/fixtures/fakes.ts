// happy-dom に無い API の偽物。テストで使うメンバーだけ動き、ほかは呼ばれたら失敗する
import { vi } from "vite-plus/test";

const unused = (name: string) => (): never => {
  throw new Error(`テストでは使わない: ${name}`);
};

/** navigator.clipboard の代わり。writeText だけ渡したものが動く */
export class FakeClipboard extends EventTarget implements Clipboard {
  readonly writeText: (data: string) => Promise<void>;
  constructor(writeText: (data: string) => Promise<void>) {
    super();
    this.writeText = writeText;
  }
  read(): Promise<ClipboardItems> {
    return Promise.reject(new Error("テストでは使わない: read"));
  }
  readText(): Promise<string> {
    return Promise.reject(new Error("テストでは使わない: readText"));
  }
  write(): Promise<void> {
    return Promise.reject(new Error("テストでは使わない: write"));
  }
}

/** canvas の 2D コンテキストの代わり。PNG 書き出しが使う fillStyle・fillRect・drawImage を記録する */
export class FakeContext2D implements CanvasRenderingContext2D {
  readonly canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  // 書き出しで使う
  fillStyle: string | CanvasGradient | CanvasPattern = "";
  readonly fillRect =
    vi.fn<(x: number, y: number, w: number, h: number) => void>();
  readonly drawImage =
    vi.fn<(image: CanvasImageSource, ...rest: Array<number>) => void>();

  // 使わない
  globalAlpha = 1;
  globalCompositeOperation: GlobalCompositeOperation = "source-over";
  strokeStyle: string | CanvasGradient | CanvasPattern = "";
  filter = "none";
  imageSmoothingEnabled = true;
  imageSmoothingQuality: ImageSmoothingQuality = "low";
  lineCap: CanvasLineCap = "butt";
  lineDashOffset = 0;
  lineJoin: CanvasLineJoin = "miter";
  lineWidth = 1;
  miterLimit = 10;
  shadowBlur = 0;
  shadowColor = "";
  shadowOffsetX = 0;
  shadowOffsetY = 0;
  direction: CanvasDirection = "inherit";
  font = "";
  fontKerning: CanvasFontKerning = "auto";
  fontStretch: CanvasFontStretch = "normal";
  fontVariantCaps: CanvasFontVariantCaps = "normal";
  letterSpacing = "0px";
  textAlign: CanvasTextAlign = "start";
  textBaseline: CanvasTextBaseline = "alphabetic";
  textRendering: CanvasTextRendering = "auto";
  wordSpacing = "0px";
  lang = "inherit";
  readonly beginPath = unused("beginPath");
  readonly clip = unused("clip");
  readonly fill = unused("fill");
  readonly isPointInPath = unused("isPointInPath");
  readonly isPointInStroke = unused("isPointInStroke");
  readonly stroke = unused("stroke");
  readonly createConicGradient = unused("createConicGradient");
  readonly createLinearGradient = unused("createLinearGradient");
  readonly createPattern = unused("createPattern");
  readonly createRadialGradient = unused("createRadialGradient");
  readonly createImageData = unused("createImageData");
  readonly getImageData = unused("getImageData");
  readonly putImageData = unused("putImageData");
  readonly arc = unused("arc");
  readonly arcTo = unused("arcTo");
  readonly bezierCurveTo = unused("bezierCurveTo");
  readonly closePath = unused("closePath");
  readonly ellipse = unused("ellipse");
  readonly lineTo = unused("lineTo");
  readonly moveTo = unused("moveTo");
  readonly quadraticCurveTo = unused("quadraticCurveTo");
  readonly rect = unused("rect");
  readonly roundRect = unused("roundRect");
  readonly getLineDash = unused("getLineDash");
  readonly setLineDash = unused("setLineDash");
  readonly clearRect = unused("clearRect");
  readonly strokeRect = unused("strokeRect");
  readonly getContextAttributes = unused("getContextAttributes");
  readonly isContextLost = unused("isContextLost");
  readonly reset = unused("reset");
  readonly restore = unused("restore");
  readonly save = unused("save");
  readonly fillText = unused("fillText");
  readonly measureText = unused("measureText");
  readonly strokeText = unused("strokeText");
  readonly getTransform = unused("getTransform");
  readonly resetTransform = unused("resetTransform");
  readonly rotate = unused("rotate");
  readonly scale = unused("scale");
  readonly setTransform = unused("setTransform");
  readonly transform = unused("transform");
  readonly translate = unused("translate");
  readonly drawFocusIfNeeded = unused("drawFocusIfNeeded");
}
