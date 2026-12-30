import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share2 } from 'lucide-react';
import type { LabelEntry } from '../types/label';
import { buildWhatsAppText, buildWhatsAppUrl, formatDateBr } from '../utils/labelLogic';
import {
  renderConferenceImageBlob,
  renderConferenceImageToCanvas,
} from '../utils/reportCanvas';

interface WhatsAppExportPanelProps {
  selectedDate: string;
  labels: LabelEntry[];
  photoMap: Record<string, string>;
}

export const WhatsAppExportPanel: React.FC<WhatsAppExportPanelProps> = ({
  selectedDate,
  labels,
  photoMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [includePhotos, setIncludePhotos] = useState(true);
  const [includeStore, setIncludeStore] = useState(true);
  const [includeTime, setIncludeTime] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [copiedText, setCopiedText] = useState(false);
  const [busyShare, setBusyShare] = useState(false);

  const whatsappText = useMemo(
    () =>
      buildWhatsAppText(selectedDate, labels, {
        includeStore,
        includeTime,
      }),
    [selectedDate, labels, includeStore, includeTime],
  );

  const whatsappUrl = useMemo(() => buildWhatsAppUrl(whatsappText), [whatsappText]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    void renderConferenceImageToCanvas(canvas, {
      dateKey: selectedDate,
      labels,
      photoMap,
      includePhotos,
      includeStore,
    }).then(() => {
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, [selectedDate, labels, photoMap, includePhotos, includeStore]);

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? '' : prev));
    }, 3500);
  };

  const handleDownloadImage = async () => {
    const blob = await renderConferenceImageBlob({
      dateKey: selectedDate,
      labels,
      photoMap,
      includePhotos,
      includeStore,
    });
    if (!blob) {
      showTempFeedback('Não foi possível gerar a imagem.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `conferencia-etiquetas-${selectedDate}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showTempFeedback(`Imagem salva: conferencia-etiquetas-${selectedDate}.png`);
  };

  const handleCopyImage = async () => {
    try {
      const blob = await renderConferenceImageBlob({
        dateKey: selectedDate,
        labels,
        photoMap,
        includePhotos,
        includeStore,
      });
      if (!blob || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        await handleDownloadImage();
        showTempFeedback('Imagem baixada para anexar no WhatsApp.');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showTempFeedback('Imagem copiada! Cole diretamente no WhatsApp (Ctrl+V).');
    } catch {
      await handleDownloadImage();
      showTempFeedback('Imagem baixada para anexar no WhatsApp.');
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopiedText(true);
      showTempFeedback('Texto com quantidade e cargas em ordem copiado.');
      window.setTimeout(() => setCopiedText(false), 2200);
    } catch {
      showTempFeedback('Selecione e copie o texto manualmente.');
    }
  };

  const handleShareWhatsApp = async () => {
    setBusyShare(true);
    try {
      const blob = await renderConferenceImageBlob({
        dateKey: selectedDate,
        labels,
        photoMap,
        includePhotos,
        includeStore,
      });

      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], `conferencia-${selectedDate}.png`, {
          type: 'image/png',
        });
        const shareData: ShareData = {
          title: `Conferência de Etiquetas - ${formatDateBr(selectedDate)}`,
          text: whatsappText,
          files: [file],
        };
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share(shareData);
          showTempFeedback('Relatório enviado pelo compartilhamento.');
          return;
        }
      }

      // Desktop fallback: download PNG image + copy text so user can paste/attach on WhatsApp Web
      await handleDownloadImage();
      try {
        await navigator.clipboard.writeText(whatsappText);
      } catch {
        // Ignore clipboard errors if blocked
      }
      showTempFeedback('Imagem PNG baixada e texto copiado! Use "Abrir WhatsApp" para enviar.');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      await handleDownloadImage();
      showTempFeedback('Imagem baixada. Use "Abrir WhatsApp" para enviar.');
    } finally {
      setBusyShare(false);
    }
  };

  return (
    <section
      aria-label="Exportação de imagem e resumo para WhatsApp"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Relatório para WhatsApp
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Imagem gerada com a quantidade total e o número das cargas em ordem
          </p>
        </div>
        <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums whitespace-nowrap">
          {labels.length} {labels.length === 1 ? 'item' : 'itens'} · {formatDateBr(selectedDate)}
        </span>
      </div>

      <div className="flex flex-wrap gap-4 py-3.5 text-sm text-slate-700">
        <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includePhotos}
            onChange={(e) => setIncludePhotos(e.target.checked)}
            className="w-4 h-4 accent-slate-900 rounded cursor-pointer"
          />
          <span>Incluir fotos na imagem</span>
        </label>
        <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeStore}
            onChange={(e) => setIncludeStore(e.target.checked)}
            className="w-4 h-4 accent-slate-900 rounded cursor-pointer"
          />
          <span>Mostrar loja</span>
        </label>
        <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeTime}
            onChange={(e) => setIncludeTime(e.target.checked)}
            className="w-4 h-4 accent-slate-900 rounded cursor-pointer"
          />
          <span>Horário no texto</span>
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-100 p-2 sm:p-3 overflow-hidden">
        <canvas
          ref={canvasRef}
          data-testid="whatsapp-preview-canvas"
          aria-label={`Pré-visualização da imagem de conferência de ${formatDateBr(selectedDate)} com ${labels.length} etiquetas`}
          className="w-full h-auto rounded-lg block"
        />
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor="whatsapp-text-preview"
            className="text-xs font-semibold text-slate-700"
          >
            Legenda / Mensagem do WhatsApp
          </label>
          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-200 rounded-md bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedText ? 'Copiado' : 'Copiar texto'}
          </button>
        </div>
        <textarea
          id="whatsapp-text-preview"
          readOnly
          rows={Math.min(8, Math.max(4, labels.length + 3))}
          value={whatsappText}
          className="w-full px-3 py-2.5 text-xs font-mono leading-relaxed bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none"
        />
      </div>

      {feedback ? (
        <div
          role="status"
          className="mt-3 px-3.5 py-2.5 text-xs font-medium bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-lg"
        >
          {feedback}
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={labels.length === 0 || busyShare}
          onClick={handleShareWhatsApp}
          className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
        >
          <Share2 className="w-4 h-4 shrink-0" />
          {busyShare ? 'Preparando imagem...' : 'Enviar Imagem + Resumo no WhatsApp'}
        </button>

        <button
          type="button"
          disabled={labels.length === 0}
          onClick={handleDownloadImage}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          Baixar Imagem PNG
        </button>

        <button
          type="button"
          disabled={labels.length === 0}
          onClick={handleCopyImage}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
        >
          <Copy className="w-4 h-4 shrink-0" />
          Copiar Imagem
        </button>

        <a
          href={labels.length > 0 ? whatsappUrl : undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={labels.length === 0}
          onClick={(e) => {
            if (labels.length === 0) e.preventDefault();
          }}
          className={`sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold border border-slate-300 rounded-lg transition-colors ${
            labels.length === 0
              ? 'opacity-45 pointer-events-none text-slate-400'
              : 'text-slate-800 hover:bg-slate-50'
          }`}
        >
          <ExternalLink className="w-4 h-4 shrink-0" />
          Abrir WhatsApp com Texto da Lista
        </a>
      </div>
    </section>
  );
};
