import type { LabelEntry } from '../types/label';
import { formatDateBr, getDateWeekdayPt, sortLabelsByOrder } from './labelLogic';

export interface RenderReportOptions {
  dateKey: string;
  labels: LabelEntry[];
  photoMap: Record<string, string>;
  includePhotos: boolean;
  includeStore: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderConferenceImageToCanvas(
  canvas: HTMLCanvasElement,
  options: RenderReportOptions,
): Promise<void> {
  const ordered = sortLabelsByOrder(options.labels);
  const width = 1080;
  const paddingX = 56;
  const headerHeight = 232;
  const rowHeight = options.includePhotos ? 128 : 88;
  const rowGap = 14;
  const footerHeight = 86;
  const contentHeight =
    ordered.length > 0 ? ordered.length * rowHeight + (ordered.length - 1) * rowGap : 180;
  const height = headerHeight + 36 + contentHeight + footerHeight;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Preload photos when requested
  const loadedImages: Record<string, HTMLImageElement | null> = {};
  if (options.includePhotos) {
    await Promise.all(
      ordered.map(async (item) => {
        const src = options.photoMap[item.id] || item.bundledPhotoPath || '';
        if (src) {
          loadedImages[item.id] = await loadImage(src);
        }
      }),
    );
  }

  // Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Top Header Band
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, headerHeight);

  // Subtle yellow accent bar at very top matching industrial pallet label
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, width, 10);

  // Header brand & title
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CONFERÊNCIA DE ETIQUETAS', paddingX, 62);

  const dateBr = formatDateBr(options.dateKey);
  const weekday = getDateWeekdayPt(options.dateKey);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(dateBr, paddingX, 118);

  if (weekday) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
    ctx.fillText(weekday, paddingX, 152);
  }

  // Summary Count Block (Yellow Thermal Label Look)
  const countBoxW = 280;
  const countBoxH = 122;
  const countBoxX = width - paddingX - countBoxW;
  const countBoxY = 48;
  drawRoundedRect(ctx, countBoxX, countBoxY, countBoxW, countBoxH, 16);
  ctx.fillStyle = '#FACC15';
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOTAL DE ETIQUETAS', countBoxX + countBoxW / 2, countBoxY + 38);

  ctx.font = '800 56px "JetBrains Mono", monospace';
  ctx.fillText(String(ordered.length), countBoxX + countBoxW / 2, countBoxY + 100);
  ctx.textAlign = 'left';

  // Column heading strip
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ORDEM E NÚMERO DAS CARGAS', paddingX, 206);

  // Rows
  let currentY = headerHeight + 36;
  if (ordered.length === 0) {
    drawRoundedRect(ctx, paddingX, currentY, width - paddingX * 2, 150, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '600 24px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Nenhuma etiqueta registrada nesta data.', width / 2, currentY + 84);
    ctx.textAlign = 'left';
  } else {
    for (const label of ordered) {
      const cardW = width - paddingX * 2;
      drawRoundedRect(ctx, paddingX, currentY, cardW, rowHeight, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Order Index Box
      const orderW = 78;
      const orderH = rowHeight - 24;
      const orderX = paddingX + 14;
      const orderY = currentY + 12;
      drawRoundedRect(ctx, orderX, orderY, orderW, orderH, 10);
      ctx.fillStyle = '#0F172A';
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${label.orderIndex}º`, orderX + orderW / 2, orderY + orderH / 2 + 10);
      ctx.textAlign = 'left';

      // Optional photo thumbnail on the right (only when photo exists)
      const thumbSize = rowHeight - 24;
      const thumbX = paddingX + cardW - thumbSize - 14;
      const thumbY = currentY + 12;
      const img = loadedImages[label.id];
      const hasRenderedPhoto = Boolean(options.includePhotos && img);

      if (hasRenderedPhoto && img) {
        ctx.save();
        drawRoundedRect(ctx, thumbX, thumbY, thumbSize, thumbSize, 10);
        ctx.clip();
        const imgAspect = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgAspect > 1) {
          sw = img.height;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, thumbX, thumbY, thumbSize, thumbSize);
        ctx.restore();

        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, thumbX, thumbY, thumbSize, thumbSize, 10);
        ctx.stroke();
      }

      // Main text block
      const textX = orderX + orderW + 24;
      const textMaxW =
        hasRenderedPhoto ? thumbX - textX - 18 : paddingX + cardW - textX - 24;

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText(label.cargaNumber, textX, currentY + (options.includePhotos ? 52 : 44), textMaxW);

      const metaParts: string[] = [];
      if (options.includeStore && label.loja) metaParts.push(label.loja);
      if (label.setor) metaParts.push(label.setor);
      if (label.labelTimestamp) metaParts.push(label.labelTimestamp);

      ctx.fillStyle = '#475569';
      ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
      const metaText = metaParts.join(' · ') || 'Etiqueta conferida';
      ctx.fillText(metaText, textX, currentY + (options.includePhotos ? 92 : 70), textMaxW);

      if (options.includePhotos && label.empresa) {
        ctx.fillStyle = '#64748B';
        ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
        ctx.fillText(label.empresa, textX, currentY + 114, textMaxW);
      }

      currentY += rowHeight + rowGap;
    }
  }

  // Footer
  const footerY = height - 34;
  ctx.fillStyle = '#64748B';
  ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`ConfereCarga · ${ordered.length} ${ordered.length === 1 ? 'etiqueta listada' : 'etiquetas listadas'} em ordem`, paddingX, footerY);

  ctx.textAlign = 'right';
  ctx.fillText(dateBr, width - paddingX, footerY);
  ctx.textAlign = 'left';
}

export async function renderConferenceImageBlob(options: RenderReportOptions): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  await renderConferenceImageToCanvas(canvas, options);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
