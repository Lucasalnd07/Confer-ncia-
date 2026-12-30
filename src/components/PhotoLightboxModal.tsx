import React from 'react';
import { X } from 'lucide-react';
import type { LabelEntry } from '../types/label';

interface PhotoLightboxModalProps {
  label: LabelEntry | null;
  photoUrl: string;
  onClose: () => void;
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  label,
  photoUrl,
  onClose,
}) => {
  if (!label || !photoUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div>
            <h2 id="lightbox-title" className="font-mono text-base font-bold text-slate-900">
              {label.orderIndex}º · Carga {label.cargaNumber}
            </h2>
            <p className="text-xs text-slate-600">
              {[label.loja, label.setor, label.labelTimestamp].filter(Boolean).join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar visualização da foto"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh] overflow-auto">
          <img
            src={photoUrl}
            alt={`Foto completa da etiqueta ${label.cargaNumber}`}
            referrerPolicy="no-referrer"
            className="max-h-[65vh] w-auto rounded-lg border border-slate-200"
          />
        </div>
      </div>
    </div>
  );
};
