import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getViewportForBounds, useReactFlow, type ReactFlowInstance } from '@xyflow/react';
import { toSvg } from 'html-to-image';
import { useTranslation } from 'react-i18next';
import { LOCALE_AUTONYMS } from '../i18n';
import { useStore, type AppNode } from '../store';
import { LanguageIcon } from './CanvasMenuIcons';
import { ShareIcon } from './ShareDialog';
import { priorityColor } from './edges/priorityColor';
import { CANVAS_THEME_PALETTES, LIGHT_CANVAS_EXPORT_TOKENS } from '../theme/canvasPalette';
import { useThemePreference, type ThemePreference } from '../theme';

// 左上角菜单(照搬 excalidraw):汉堡按钮 → 下拉「打开 / 保存到文件 / 重置画布」。
// 画布文档 = {nodes, edges}(与 localStorage 持久化同源)。前开发期:保存=下载 .json,打开=替换当前画布。
const halo = { textShadow: '0 1px 2px var(--color-paper), 0 0 2px var(--color-paper)' };

// 文件名时间戳:oni-canvas-20260627-1430.json(本地时区,便于排序)
function stamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

const EXPORT_PADDING = 96;
const EXPORT_MIN_WIDTH = 1024;
const EXPORT_MIN_HEIGHT = 768;
const EXPORT_MAX_SIZE = 3200;
const PAPER_BG = CANVAS_THEME_PALETTES.light.canvas;
const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
const EXPORT_WATERMARK_LEFT = 28;
const EXPORT_WATERMARK_TOP = 24;
const EXPORT_WATERMARK_FONT = 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
const EXPORT_LINE_COLOR = CANVAS_THEME_PALETTES.light.edge;
const EXPORT_MAROON = CANVAS_THEME_PALETTES.light.edgeSelected;
const EXPORT_MIN_LINE_WIDTH = 1.6;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
type ExportBounds = { x: number; y: number; width: number; height: number };
type CanvasExportMessages = {
  renderEdgesFailed: string;
  imageDecodeFailed: (fallback: string, path: string) => string;
  processCanvasImagesFailed: string;
  decodeScreenshotFailed: string;
  createPngCanvasFailed: string;
  emptyCanvasExport: string;
  canvasNotReady: string;
  canvasBoundsNotReady: string;
  generatePngFailed: string;
  watermark: { accent: string; body: string; domain: string };
};
type ExportRasterImage = {
  element: HTMLImageElement;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  objectFit: string;
  filter: string;
};
type ExportEdgePath = {
  d: string;
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
  strokeLinecap: string;
  strokeLinejoin: string;
  opacity: number;
  markerStart: boolean;
  markerEnd: boolean;
};

function downloadUrl(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

async function waitForPaintAndImages(root: HTMLElement) {
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  await document.fonts?.ready.catch(() => undefined);
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(images.map((img) => {
    if (img.complete) return undefined;
    return new Promise<void>((resolve) => {
      img.addEventListener('load', () => resolve(), { once: true });
      img.addEventListener('error', () => resolve(), { once: true });
    });
  }));
}

function resolvedSvgColor(path: SVGPathElement) {
  const tone = path.dataset.oniEdgeTone;
  if (tone === 'danger') return CANVAS_THEME_PALETTES.light.danger;
  if (tone === 'selected') return EXPORT_MAROON;
  if (tone === 'default') return EXPORT_LINE_COLOR;
  if (tone === 'priority') {
    const level = Number(path.dataset.oniEdgePriority);
    if (Number.isInteger(level)) return priorityColor(level);
  }
  const computed = getComputedStyle(path).stroke;
  if (computed && computed !== 'none' && !computed.includes('var(')) return computed;
  const inline = path.style.stroke || path.getAttribute('stroke') || '';
  if (inline.includes('codex-maroon')) return EXPORT_MAROON;
  if (inline && inline !== 'none' && !inline.includes('var(')) return inline;
  return EXPORT_LINE_COLOR;
}

function hasSvgMarker(path: SVGPathElement, side: 'start' | 'end') {
  const computed = getComputedStyle(path);
  const value = side === 'start'
    ? path.getAttribute('marker-start') || path.style.markerStart || computed.markerStart
    : path.getAttribute('marker-end') || path.style.markerEnd || computed.markerEnd;
  return !!value && value !== 'none';
}

function collectExportEdges(viewport: HTMLElement): ExportEdgePath[] {
  return Array.from(viewport.querySelectorAll<SVGPathElement>('.react-flow__edge-path'))
    .map((path) => {
      const style = getComputedStyle(path);
      const d = path.getAttribute('d') ?? '';
      const strokeWidth = Number.parseFloat(style.strokeWidth || path.style.strokeWidth || '1.6');
      const opacity = Number.parseFloat(style.opacity || '1');
      const dash = style.strokeDasharray || path.style.strokeDasharray || '';
      return {
        d,
        stroke: resolvedSvgColor(path),
        strokeWidth: Number.isFinite(strokeWidth) ? strokeWidth : EXPORT_MIN_LINE_WIDTH,
        strokeDasharray: dash && dash !== 'none' ? dash : undefined,
        strokeLinecap: style.strokeLinecap || 'round',
        strokeLinejoin: style.strokeLinejoin || 'round',
        opacity: Number.isFinite(opacity) ? opacity : 1,
        markerStart: hasSvgMarker(path, 'start'),
        markerEnd: hasSvgMarker(path, 'end'),
      };
    })
    .filter((edge) => edge.d);
}

function appendExportMarker(defs: SVGDefsElement, id: string, stroke: string, scale: number) {
  const ns = 'http://www.w3.org/2000/svg';
  const marker = document.createElementNS(ns, 'marker');
  marker.setAttribute('id', id);
  marker.setAttribute('viewBox', '0 0 13 12');
  marker.setAttribute('refX', '11');
  marker.setAttribute('refY', '6');
  marker.setAttribute('markerWidth', String(14 * scale));
  marker.setAttribute('markerHeight', String(13 * scale));
  marker.setAttribute('orient', 'auto-start-reverse');
  marker.setAttribute('markerUnits', 'userSpaceOnUse');

  const arrow = document.createElementNS(ns, 'path');
  arrow.setAttribute('d', 'M1 3.6 Q 6.5 4.7 11 6 Q 6.5 7.3 1 8.4');
  arrow.setAttribute('fill', 'none');
  arrow.setAttribute('stroke', stroke);
  arrow.setAttribute('stroke-width', String(1.6 * scale));
  arrow.setAttribute('stroke-linecap', 'round');
  arrow.setAttribute('stroke-linejoin', 'round');
  marker.append(arrow);
  defs.append(marker);
}

function scaleDasharray(value: string | undefined, scale: number) {
  if (!value) return undefined;
  const parts = value.match(/-?\d*\.?\d+/g);
  if (!parts?.length) return value;
  return parts.map((part) => String(Number(part) * scale)).join(' ');
}

function createExportEdgeSvg(
  edges: readonly ExportEdgePath[],
  width: number,
  height: number,
  imageViewport: { x: number; y: number; zoom: number },
) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('xmlns', ns);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const defs = document.createElementNS(ns, 'defs');
  const group = document.createElementNS(ns, 'g');
  group.setAttribute('transform', `translate(${imageViewport.x} ${imageViewport.y}) scale(${imageViewport.zoom})`);
  svg.append(defs, group);

  // 大画布被 fit 缩小时，线宽、虚线节奏和箭头反向补偿，避免最终 PNG 中低于一个像素。
  const inverseZoom = 1 / Math.min(imageViewport.zoom, 1);
  edges.forEach((edge, index) => {
    const markerId = `oni-export-arrow-${index}`;
    if (edge.markerStart || edge.markerEnd) appendExportMarker(defs, markerId, edge.stroke, inverseZoom);

    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', edge.d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', edge.stroke);
    path.setAttribute('stroke-width', String(Math.max(edge.strokeWidth, EXPORT_MIN_LINE_WIDTH * inverseZoom)));
    path.setAttribute('stroke-linecap', edge.strokeLinecap);
    path.setAttribute('stroke-linejoin', edge.strokeLinejoin);
    if (edge.opacity !== 1) path.setAttribute('opacity', String(edge.opacity));
    const dash = scaleDasharray(edge.strokeDasharray, inverseZoom);
    if (dash) path.setAttribute('stroke-dasharray', dash);
    if (edge.markerStart) path.setAttribute('marker-start', `url(#${markerId})`);
    if (edge.markerEnd) path.setAttribute('marker-end', `url(#${markerId})`);
    group.append(path);
  });
  return svg;
}

function loadSvgImage(svg: SVGSVGElement, messages: CanvasExportMessages) {
  const source = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(messages.renderEdgesFailed));
    };
    image.src = url;
  });
}

function normalizeRenderError(error: unknown, fallback: string, messages: CanvasExportMessages) {
  if (error instanceof Error) return error;
  if (error instanceof Event) {
    const target = error.target;
    if (target instanceof HTMLImageElement) {
      const source = target.currentSrc || target.src;
      if (source && !source.startsWith('data:') && !source.startsWith('blob:')) {
        try {
          return new Error(messages.imageDecodeFailed(fallback, new URL(source, window.location.href).pathname));
        } catch {
          // 继续返回通用错误。
        }
      }
    }
  }
  return new Error(fallback);
}

async function renderExportStageCanvas(
  stage: HTMLElement,
  width: number,
  height: number,
  imageViewport: { x: number; y: number; zoom: number },
  messages: CanvasExportMessages,
) {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  let svgDataUrl: string;
  try {
    svgDataUrl = await toSvg(stage, {
      width,
      height,
      cacheBust: true,
      skipFonts: true,
      imagePlaceholder: TRANSPARENT_PIXEL,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${imageViewport.x}px, ${imageViewport.y}px) scale(${imageViewport.zoom})`,
        transformOrigin: 'top left',
      },
    });
  } catch (error) {
    throw normalizeRenderError(error, messages.processCanvasImagesFailed, messages);
  }

  // WebKit 会将含 foreignObject 的 Blob SVG 视为跨域图片，画到 Canvas 后会被标记为 tainted。
  // 使用同源 Data URL，同时让游戏图标走最终 Canvas 的独立位图图层。
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const nextImage = new Image();
    nextImage.crossOrigin = 'anonymous';
    nextImage.decoding = 'async';
    nextImage.onload = () => resolve(nextImage);
    nextImage.onerror = (event) => reject(normalizeRenderError(event, messages.decodeScreenshotFailed, messages));
    nextImage.src = svgDataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(messages.createPngCanvasFailed);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function isCanvasSafeImage(image: HTMLImageElement) {
  const source = image.currentSrc || image.src;
  if (!source) return false;
  if (source.startsWith('data:') || source.startsWith('blob:')) return true;
  try {
    return new URL(source, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

function collectExportImages(
  viewport: HTMLElement,
  currentViewport: { x: number; y: number; zoom: number },
): ExportRasterImage[] {
  const flowRoot = viewport.closest<HTMLElement>('.react-flow');
  if (!flowRoot) return [];

  const rootRect = flowRoot.getBoundingClientRect();
  const zoom = currentViewport.zoom || 1;
  return Array.from(viewport.querySelectorAll<HTMLImageElement>('img'))
    .flatMap((image) => {
      const rect = image.getBoundingClientRect();
      const style = getComputedStyle(image);
      if (
        !image.complete
        || image.naturalWidth <= 0
        || image.naturalHeight <= 0
        || rect.width <= 0
        || rect.height <= 0
        || style.display === 'none'
        || style.visibility === 'hidden'
        || !isCanvasSafeImage(image)
      ) return [];

      const opacity = Number.parseFloat(style.opacity || '1');
      return [{
        element: image,
        x: (rect.left - rootRect.left - currentViewport.x) / zoom,
        y: (rect.top - rootRect.top - currentViewport.y) / zoom,
        width: rect.width / zoom,
        height: rect.height / zoom,
        opacity: Number.isFinite(opacity) ? opacity : 1,
        objectFit: style.objectFit || 'fill',
        filter: image.dataset.oniExportFilter
          || (image.classList.contains('oni-mat-icon') ? CANVAS_THEME_PALETTES.light.gameIconFilter : style.filter)
          || 'none',
      }];
    });
}

function drawExportImages(
  canvas: HTMLCanvasElement,
  images: readonly ExportRasterImage[],
  logicalWidth: number,
  imageViewport: { x: number; y: number; zoom: number },
  messages: CanvasExportMessages,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(messages.createPngCanvasFailed);
  const outputScale = canvas.width / logicalWidth;

  for (const image of images) {
    const boxX = (imageViewport.x + image.x * imageViewport.zoom) * outputScale;
    const boxY = (imageViewport.y + image.y * imageViewport.zoom) * outputScale;
    const boxWidth = image.width * imageViewport.zoom * outputScale;
    const boxHeight = image.height * imageViewport.zoom * outputScale;
    const naturalWidth = image.element.naturalWidth;
    const naturalHeight = image.element.naturalHeight;
    let drawX = boxX;
    let drawY = boxY;
    let drawWidth = boxWidth;
    let drawHeight = boxHeight;

    if (image.objectFit === 'contain' || image.objectFit === 'cover' || image.objectFit === 'scale-down' || image.objectFit === 'none') {
      let scale = image.objectFit === 'cover'
        ? Math.max(boxWidth / naturalWidth, boxHeight / naturalHeight)
        : Math.min(boxWidth / naturalWidth, boxHeight / naturalHeight);
      if (image.objectFit === 'none') scale = 1;
      if (image.objectFit === 'scale-down') scale = Math.min(scale, 1);
      drawWidth = naturalWidth * scale;
      drawHeight = naturalHeight * scale;
      drawX += (boxWidth - drawWidth) / 2;
      drawY += (boxHeight - drawHeight) / 2;
    }

    ctx.save();
    ctx.globalAlpha = clamp(image.opacity, 0, 1);
    if (image.filter !== 'none') ctx.filter = image.filter;
    if (image.objectFit === 'cover') {
      ctx.beginPath();
      ctx.rect(boxX, boxY, boxWidth, boxHeight);
      ctx.clip();
    }
    ctx.drawImage(image.element, drawX, drawY, drawWidth, drawHeight);
    ctx.restore();
  }
}

function contentBounds(
  flow: ReactFlowInstance<AppNode>,
  nodes: AppNode[],
  viewport: HTMLElement,
): ExportBounds {
  const base = flow.getNodesBounds(nodes);
  let minX = base.x;
  let minY = base.y;
  let maxX = base.x + base.width;
  let maxY = base.y + base.height;
  const flowRoot = viewport.closest<HTMLElement>('.react-flow');
  if (!flowRoot) return base;

  const rootRect = flowRoot.getBoundingClientRect();
  const currentViewport = flow.getViewport();
  const zoom = currentViewport.zoom || 1;
  const selector = [
    '.react-flow__node',
    '.react-flow__node *',
    '.react-flow__edgelabel-renderer > *',
    '.react-flow__edgelabel-renderer > * *',
    '.react-flow__edge-path',
  ].join(',');
  for (const element of viewport.querySelectorAll<Element>(selector)) {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const left = (rect.left - rootRect.left - currentViewport.x) / zoom;
    const top = (rect.top - rootRect.top - currentViewport.y) / zoom;
    minX = Math.min(minX, left);
    minY = Math.min(minY, top);
    maxX = Math.max(maxX, left + rect.width / zoom);
    maxY = Math.max(maxY, top + rect.height / zoom);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function hasDirectText(element: HTMLElement) {
  return Array.from(element.childNodes)
    .some((child) => child.nodeType === Node.TEXT_NODE && !!child.textContent?.trim());
}

function freezeExportLayout(sourceRoot: HTMLElement, clonedRoot: HTMLElement, liveZoom: number) {
  const visit = (source: Node, clone: Node) => {
    if (source instanceof HTMLElement && clone instanceof HTMLElement) {
      clone.style.setProperty('animation', 'none', 'important');
      clone.style.setProperty('transition', 'none', 'important');
      clone.style.setProperty('text-size-adjust', 'none', 'important');
      clone.style.setProperty('-webkit-text-size-adjust', 'none', 'important');

      const rect = source.getBoundingClientRect();
      if (source.classList.contains('react-flow__node')) {
        clone.style.width = `${rect.width / liveZoom}px`;
        clone.style.height = `${rect.height / liveZoom}px`;
      }

      if (hasDirectText(source)) {
        const computed = getComputedStyle(source);
        const fontSize = Number.parseFloat(computed.fontSize) || 12;
        const parsedLineHeight = Number.parseFloat(computed.lineHeight);
        const lineHeight = Number.isFinite(parsedLineHeight) ? parsedLineHeight : fontSize * 1.25;
        const logicalWidth = rect.width / liveZoom;
        const logicalHeight = rect.height / liveZoom;
        const singleLine = computed.whiteSpace.includes('nowrap') || logicalHeight <= lineHeight * 1.45;

        // 导出不依赖跨域 Google Fonts；系统字体无需下载，也能在 SVG foreignObject 中直接使用。
        clone.style.fontFamily = EXPORT_WATERMARK_FONT;
        clone.style.fontSize = computed.fontSize;
        clone.style.fontWeight = computed.fontWeight;
        clone.style.lineHeight = computed.lineHeight;
        clone.style.letterSpacing = computed.letterSpacing;
        if (singleLine) {
          // 同时写 shorthand 与新拆分属性，覆盖 WebKit/Firefox 在 foreignObject 中的差异。
          clone.style.setProperty('white-space', 'nowrap', 'important');
          clone.style.setProperty('text-wrap-mode', 'nowrap', 'important');
          clone.style.setProperty('overflow-wrap', 'normal', 'important');
          clone.style.setProperty('word-break', 'keep-all', 'important');
          clone.style.setProperty('flex-shrink', '0', 'important');
          clone.style.setProperty('min-width', `${Math.ceil(logicalWidth) + 1}px`, 'important');
        }
      }
    }

    const sourceChildren = Array.from(source.childNodes);
    const cloneChildren = Array.from(clone.childNodes);
    for (let index = 0; index < Math.min(sourceChildren.length, cloneChildren.length); index += 1) {
      visit(sourceChildren[index], cloneChildren[index]);
    }
  };
  visit(sourceRoot, clonedRoot);
}

function createExportStage(
  viewport: HTMLElement,
  width: number,
  height: number,
  imageViewport: { x: number; y: number; zoom: number },
  liveZoom: number,
) {
  const stage = viewport.cloneNode(true) as HTMLElement;
  freezeExportLayout(viewport, stage, liveZoom);
  stage.querySelector('.react-flow__edges')?.remove();
  // html-to-image 在 WebView 的 foreignObject 中会偶发解码失败。保留图片盒子的布局，
  // 但不让克隆图片进入 SVG；最终使用原页面已经成功加载的图片单独合成。
  for (const image of stage.querySelectorAll<HTMLImageElement>('img')) {
    image.removeAttribute('srcset');
    image.src = TRANSPARENT_PIXEL;
    image.style.setProperty('visibility', 'hidden', 'important');
  }
  stage.dataset.oniExportStage = 'true';
  stage.dataset.theme = 'light';
  Object.assign(stage.style, {
    width: `${width}px`,
    height: `${height}px`,
    transform: `translate(${imageViewport.x}px, ${imageViewport.y}px) scale(${imageViewport.zoom})`,
    transformOrigin: 'top left',
    pointerEvents: 'none',
  });

  const host = document.createElement('div');
  host.dataset.theme = 'light';
  host.style.colorScheme = 'light';
  for (const [property, value] of Object.entries(LIGHT_CANVAS_EXPORT_TOKENS)) {
    host.style.setProperty(property, value, 'important');
  }
  Object.assign(host.style, {
    position: 'fixed',
    left: '-100000px',
    top: '0',
    width: `${width}px`,
    height: `${height}px`,
    overflow: 'visible',
    pointerEvents: 'none',
  });
  host.append(stage);
  document.body.append(host);
  return { stage, remove: () => host.remove() };
}

function drawExportWatermark(canvas: HTMLCanvasElement, logicalWidth: number, messages: CanvasExportMessages) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(messages.createPngCanvasFailed);

  // html-to-image 会按设备像素比放大 Canvas；先缩回逻辑坐标，保证水印尺寸始终一致。
  const outputScale = canvas.width / logicalWidth;
  ctx.save();
  ctx.scale(outputScale, outputScale);
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(43, 43, 41, 0.09)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;

  ctx.font = `900 29px ${EXPORT_WATERMARK_FONT}`;
  ctx.fillStyle = 'rgba(128, 61, 95, 0.82)';
  ctx.fillText(messages.watermark.accent, EXPORT_WATERMARK_LEFT, EXPORT_WATERMARK_TOP);
  const accentWidth = ctx.measureText(messages.watermark.accent).width;

  ctx.font = `750 29px ${EXPORT_WATERMARK_FONT}`;
  ctx.fillStyle = 'rgba(118, 104, 113, 0.56)';
  ctx.fillText(messages.watermark.body, EXPORT_WATERMARK_LEFT + accentWidth, EXPORT_WATERMARK_TOP);

  ctx.font = `800 11px ${EXPORT_WATERMARK_FONT}`;
  ctx.fillStyle = 'rgba(64, 61, 63, 0.34)';
  ctx.fillText(messages.watermark.domain, EXPORT_WATERMARK_LEFT + 2, EXPORT_WATERMARK_TOP + 29 * 0.98 + 4);
  ctx.restore();
}

async function renderCanvasPng(flow: ReactFlowInstance<AppNode>, messages: CanvasExportMessages) {
  const nodes = flow.getNodes().filter((n) => !n.hidden);
  if (nodes.length === 0) throw new Error(messages.emptyCanvasExport);

  const viewport = document.querySelector<HTMLElement>('.oni-main-flow .react-flow__viewport');
  if (!viewport) throw new Error(messages.canvasNotReady);

  await waitForPaintAndImages(viewport);
  const bounds = contentBounds(flow, nodes, viewport);
  if (bounds.width <= 0 || bounds.height <= 0) throw new Error(messages.canvasBoundsNotReady);

  const width = clamp(Math.ceil(bounds.width + EXPORT_PADDING * 2), EXPORT_MIN_WIDTH, EXPORT_MAX_SIZE);
  const height = clamp(Math.ceil(bounds.height + EXPORT_PADDING * 2), EXPORT_MIN_HEIGHT, EXPORT_MAX_SIZE);
  const imageViewport = getViewportForBounds(bounds, width, height, 0.1, 2, `${EXPORT_PADDING}px`);
  const exportEdges = collectExportEdges(viewport);
  const currentViewport = flow.getViewport();
  const exportImages = collectExportImages(viewport, currentViewport);
  const exportStage = createExportStage(viewport, width, height, imageViewport, currentViewport.zoom || 1);

  try {
    await waitForPaintAndImages(exportStage.stage);
    const nodeCanvas = await renderExportStageCanvas(exportStage.stage, width, height, imageViewport, messages);

    const canvas = document.createElement('canvas');
    canvas.width = nodeCanvas.width;
    canvas.height = nodeCanvas.height;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(messages.createPngCanvasFailed);
    ctx.fillStyle = PAPER_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 连线走原生 SVG 图层，不再经过 html-to-image 的 foreignObject。
    const edgeSvg = createExportEdgeSvg(exportEdges, width, height, imageViewport);
    const edgeImage = await loadSvgImage(edgeSvg, messages);
    ctx.drawImage(edgeImage, 0, 0, canvas.width, canvas.height);
    ctx.drawImage(nodeCanvas, 0, 0);
    drawExportImages(canvas, exportImages, width, imageViewport, messages);

    // 水印直接合成到最终位图上，不触碰用户正在查看的画布 DOM，避免导出时闪现。
    drawExportWatermark(canvas, width, messages);
    return canvas;
  } finally {
    exportStage.remove();
  }
}

function canvasToPngBlob(canvas: HTMLCanvasElement, messages: CanvasExportMessages) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(messages.generatePngFailed));
    }, 'image/png');
  });
}

function MenuItem({ icon, label, hint, onClick, danger, disabled, languageCurrent, themeCurrent }: {
  icon: ReactNode;
  label: string;
  hint?: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  languageCurrent?: { code: 'zh-CN' | 'en'; label: string };
  themeCurrent?: { code: ThemePreference; label: string };
}) {
  const current = languageCurrent ?? themeCurrent;
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      aria-haspopup={current ? 'dialog' : undefined}
      data-language-menu-trigger={languageCurrent ? '' : undefined}
      data-theme-menu-trigger={themeCurrent ? '' : undefined}
      className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-[13px] font-normal transition enabled:hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-30 ${danger ? 'text-danger' : 'text-fg'}`}>
      <span className={`grid h-4 w-4 shrink-0 place-items-center ${danger ? 'text-danger' : 'text-fg-muted'}`}>{icon}</span>
      <span className="flex-1">{label}</span>
      {current
        ? <span
            data-language-current={languageCurrent?.code}
            data-theme-current={themeCurrent?.code}
            className="max-w-[96px] truncate text-[11px] font-normal text-fg-subtle"
          >{current.label}</span>
        : hint && <span className="oni-menu-shortcut text-[11px] font-normal text-fg-subtle">{hint}</span>}
    </button>
  );
}

function ThemeMenuIcon({ preference }: { preference: ThemePreference }) {
  if (preference === 'light') {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <circle cx="8" cy="8" r="2.25" />
        <path d="M8 1.5v1.4M8 13.1v1.4M1.5 8h1.4M13.1 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1" strokeLinecap="round" />
      </svg>
    );
  }
  if (preference === 'dark') {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M13.2 10.1A5.7 5.7 0 0 1 5.9 2.8a5.75 5.75 0 1 0 7.3 7.3Z" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="8.5" rx="1.2" />
      <path d="M5.5 13.5h5M8 11v2.5" strokeLinecap="round" />
    </svg>
  );
}

// 16px 线性图标(stroke=currentColor),与 codex 纸感 UI 一致
const ic = {
  undo: <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="m6.25 3.25-3.5 3.5 3.5 3.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M3.25 6.75H10a3.25 3.25 0 0 1 0 6.5H8.5" strokeLinecap="round" /></svg>,
  redo: <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="m9.75 3.25 3.5 3.5-3.5 3.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M12.75 6.75H6a3.25 3.25 0 0 0 0 6.5h1.5" strokeLinecap="round" /></svg>,
  open: <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3H6l1.5 1.5h5A1.5 1.5 0 0 1 14 6v5.5A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5z" strokeLinejoin="round" /></svg>,
  save: <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 2v8m0 0L5 7m3 3 3-3" strokeLinecap="round" strokeLinejoin="round" /><path d="M2.5 11.5v1A1.5 1.5 0 0 0 4 14h8a1.5 1.5 0 0 0 1.5-1.5v-1" strokeLinecap="round" /></svg>,
  image: <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M3.5 3h9A1.5 1.5 0 0 1 14 4.5v7a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-7A1.5 1.5 0 0 1 3.5 3z" strokeLinejoin="round" /><path d="M4 11l2.2-2.4 1.6 1.6L10 7.5l2 3.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="6" cy="5.8" r=".8" fill="currentColor" stroke="none" /></svg>,
  copyImage: <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="5" y="4" width="8" height="9" rx="1" /><path d="M3 11H2.8A.8.8 0 0 1 2 10.2V2.8A.8.8 0 0 1 2.8 2h6.4a.8.8 0 0 1 .8.8V3" strokeLinecap="round" /><path d="m6.5 11 2-2 1.5 1.5 1.5-2 1.5 2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  language: <LanguageIcon />,
  settings: <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="2.2" /><path d="M6.9 2.3h2.2l.35 1.45c.35.14.68.33.98.56l1.42-.43 1.1 1.9-1.08 1.02c.03.2.04.4.04.6s-.01.4-.04.6l1.08 1.02-1.1 1.9-1.42-.43c-.3.23-.63.42-.98.56L9.1 13.7H6.9l-.35-1.45a5.2 5.2 0 0 1-.98-.56l-1.42.43-1.1-1.9L4.13 9.2a4 4 0 0 1 0-1.2L3.05 6.98l1.1-1.9 1.42.43c.3-.23.63-.42.98-.56z" strokeLinejoin="round" /></svg>,
  trash: <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1l.5-8" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};

export function CanvasMenu({
  onOpenCanvas,
  onOpenShare,
  onOpenSettings,
}: {
  onOpenCanvas: () => void;
  onOpenShare: () => void;
  onOpenSettings: () => void;
}) {
  const { t: tCanvas } = useTranslation('canvas');
  const { t: tCommon } = useTranslation('common');
  const { t: tSettings, i18n } = useTranslation('settings');
  const themePreference = useThemePreference();
  const [open, setOpen] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [copyingPng, setCopyingPng] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const flow = useReactFlow<AppNode>();
  const canUndo = useStore((s) => s.historyPast.length > 0);
  const canRedo = useStore((s) => s.historyFuture.length > 0);
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const currentLanguage = i18n.resolvedLanguage === 'en'
    ? { code: 'en' as const, label: LOCALE_AUTONYMS.en }
    : { code: 'zh-CN' as const, label: LOCALE_AUTONYMS['zh-CN'] };
  const currentTheme = {
    code: themePreference,
    label: tSettings(`theme.${themePreference}`),
  };
  const exportMessages: CanvasExportMessages = {
    renderEdgesFailed: tCanvas('notices.renderEdgesFailed'),
    imageDecodeFailed: (fallback, path) => tCanvas('notices.imageDecodeFailed', { fallback, path }),
    processCanvasImagesFailed: tCanvas('notices.processCanvasImagesFailed'),
    decodeScreenshotFailed: tCanvas('notices.decodeScreenshotFailed'),
    createPngCanvasFailed: tCanvas('notices.createPngCanvasFailed'),
    emptyCanvasExport: tCanvas('notices.emptyCanvasExport'),
    canvasNotReady: tCanvas('notices.canvasNotReady'),
    canvasBoundsNotReady: tCanvas('notices.canvasBoundsNotReady'),
    generatePngFailed: tCanvas('notices.generatePngFailed'),
    watermark: {
      accent: tCommon('app.brandAccent'),
      body: tCommon('app.brandBody'),
      domain: tCommon('app.brandDomain'),
    },
  };

  // 点菜单外 / Esc 关闭
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // 文档模态框位于菜单之上：只让最高层消费这次 Esc。
      if (document.querySelector('[data-escape-layer="docs-modal"]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);

  const doSave = () => {
    const blob = new Blob([useStore.getState().exportCanvas()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `oni-canvas-${stamp()}.json`; a.click();
    URL.revokeObjectURL(url);
    setOpen(false);
  };
  const doExportPng = async () => {
    setOpen(false);
    setExportingPng(true);
    try {
      const canvas = await renderCanvasPng(flow, exportMessages);
      downloadUrl(canvas.toDataURL('image/png'), `oni-canvas-${stamp()}.png`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : tCanvas('notices.exportPngFailed');
      console.error('[canvas] 导出 PNG 失败:', err);
      useStore.getState().setNotice(msg);
    } finally {
      setExportingPng(false);
    }
  };
  const doCopyPng = async () => {
    setOpen(false);
    setCopyingPng(true);
    try {
      if (!window.isSecureContext || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        throw new Error(tCanvas('notices.clipboardImageUnsupported'));
      }
      if (typeof ClipboardItem.supports === 'function' && !ClipboardItem.supports('image/png')) {
        throw new Error(tCanvas('notices.clipboardPngUnsupported'));
      }

      // 立即发起 clipboard.write 以保留点击产生的用户授权；截图可在 ClipboardItem 内异步完成。
      const pngBlob = renderCanvasPng(flow, exportMessages).then((canvas) => canvasToPngBlob(canvas, exportMessages));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      useStore.getState().setNotice(tCanvas('notices.screenshotCopied'));
    } catch (err) {
      const permissionDenied = err instanceof DOMException && err.name === 'NotAllowedError';
      const msg = permissionDenied
        ? tCanvas('notices.clipboardPermissionDenied')
        : err instanceof Error ? err.message : tCanvas('notices.copyScreenshotFailed');
      console.error('[canvas] 复制截图失败:', err);
      useStore.getState().setNotice(msg);
    } finally {
      setCopyingPng(false);
    }
  };
  const doOpen = () => {
    onOpenCanvas();
    setOpen(false);
  };
  const doClear = () => {
    if (window.confirm(tCanvas('menu.clearConfirm'))) useStore.getState().resetCanvas();
    setOpen(false);
  };
  const doUndo = () => { undo(); setOpen(false); };
  const doRedo = () => { redo(); setOpen(false); };
  const doOpenShare = () => {
    setOpen(false);
    onOpenShare();
  };
  const doOpenSettings = () => {
    setOpen(false);
    onOpenSettings();
  };

  // Cmd/Ctrl+S 保存、Cmd/Ctrl+O 打开、Cmd/Ctrl+Z 撤销、Shift+Cmd/Ctrl+Z / Ctrl+Y 还原。
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      const t = e.target as HTMLElement | null;
      const editing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (editing && (k === 'z' || k === 'y')) return;
      if (k === 's') { e.preventDefault(); doSave(); }
      else if (k === 'o') { e.preventDefault(); doOpen(); }
      else if (k === 'z') { e.preventDefault(); (e.shiftKey ? useStore.getState().redo : useStore.getState().undo)(); }
      else if (k === 'y') { e.preventDefault(); useStore.getState().redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div ref={rootRef} className="oni-canvas-menu absolute left-3 top-3 z-40">
      <button onClick={() => setOpen((o) => !o)} title={tCanvas('menu.button')} aria-haspopup="menu" aria-expanded={open}
        className={`grid h-11 w-11 place-items-center rounded-none border backdrop-blur-sm transition ${open ? 'border-accent/30 bg-accent-surface' : 'border-transparent bg-transparent hover:bg-surface-glass'}`}>
        <span className="flex flex-col gap-[3.5px]" style={halo}>
          <span className="block h-[2px] w-[18px] rounded-full bg-ink" />
          <span className="block h-[2px] w-[18px] rounded-full bg-ink" />
          <span className="block h-[2px] w-[18px] rounded-full bg-ink" />
        </span>
      </button>
      {open && (
        <div role="menu" data-escape-layer="canvas-menu" className="oni-floating-panel absolute left-0 top-full mt-1.5 max-h-[calc(100dvh-5rem)] w-56 overflow-y-auto border border-divider bg-surface-glass py-1 shadow-[var(--shadow-panel)] backdrop-blur-[18px]">
          <MenuItem icon={ic.undo} label={tCanvas('menu.undo')} hint="⌘Z" onClick={doUndo} disabled={!canUndo} />
          <MenuItem icon={ic.redo} label={tCanvas('menu.redo')} hint="⇧⌘Z" onClick={doRedo} disabled={!canRedo} />
          <div className="my-1 border-t border-divider" />
          <MenuItem icon={ic.open} label={tCanvas('menu.open')} hint="⌘O" onClick={doOpen} />
          <MenuItem icon={ic.save} label={tCanvas('menu.save')} hint="⌘S" onClick={doSave} />
          <MenuItem icon={<ShareIcon size={16} />} label={tCanvas('menu.share')} onClick={doOpenShare} />
          <MenuItem icon={ic.image} label={tCanvas(exportingPng ? 'menu.exportingPng' : 'menu.exportPng')} onClick={doExportPng} disabled={exportingPng || copyingPng} />
          <MenuItem icon={ic.copyImage} label={tCanvas(copyingPng ? 'menu.copyingScreenshot' : 'menu.copyScreenshot')} onClick={doCopyPng} disabled={exportingPng || copyingPng} />
          <div className="my-1 border-t border-divider" />
          <MenuItem icon={<ThemeMenuIcon preference={themePreference} />} label={tSettings('theme.title')} themeCurrent={currentTheme} onClick={doOpenSettings} />
          <MenuItem icon={ic.language} label={tSettings('language.title')} languageCurrent={currentLanguage} onClick={doOpenSettings} />
          <MenuItem icon={ic.settings} label={tCommon('actions.settings')} onClick={doOpenSettings} />
          <div className="my-1 border-t border-divider" />
          <MenuItem icon={ic.trash} label={tCanvas('menu.clear')} onClick={doClear} danger />
        </div>
      )}
    </div>
  );
}
