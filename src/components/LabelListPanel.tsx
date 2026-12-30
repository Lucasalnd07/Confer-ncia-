import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { LabelEntry } from '../types/label';
import { formatDateBr, getDateWeekdayPt } from '../utils/labelLogic';

interface LabelListPanelProps {
  selectedDate: string;
  labels: LabelEntry[];
  photoMap: Record<string, string>;
  loading: boolean;
  onAddLabel: () => void;
  onEditLabel: (label: LabelEntry) => void;
  onDeleteLabel: (label: LabelEntry) => void;
  onMoveLabel: (fromIndex: number, toIndex: number) => void;
  onInspectPhoto: (label: LabelEntry, photoUrl: string) => void;
}

export const LabelListPanel: React.FC<LabelListPanelProps> = ({
  selectedDate,
  labels,
  photoMap,
  loading,
  onAddLabel,
  onEditLabel,
  onDeleteLabel,
  onMoveLabel,
  onInspectPhoto,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredLabels = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return labels;
    return labels.filter(
      (item) =>
        item.cargaNumber.toLowerCase().includes(q) ||
        item.loja.toLowerCase().includes(q) ||
        item.setor.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q),
    );
  }, [labels, searchTerm]);

  const isSearching = searchTerm.trim().length > 0;
  const weekday = getDateWeekdayPt(selectedDate);

  return (
    <section
      aria-label="Lista ordenada de etiquetas conferidas"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="space-y-4 pb-5 border-b border-slate-200">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {weekday} · {formatDateBr(selectedDate)}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              Etiquetas Conferidas
            </h1>
          </div>
          <span
            data-testid="selected-date-count"
            className="font-mono text-sm font-semibold text-slate-700 tabular-nums whitespace-nowrap shrink-0"
          >
            {labels.length} {labels.length === 1 ? 'etiqueta' : 'etiquetas'}
          </span>
        </div>

        <div className="relative">
          <label htmlFor="label-search-input" className="sr-only">
            Buscar carga ou loja
          </label>
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="label-search-input"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar carga, loja ou setor..."
            className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-10 space-y-3" aria-busy="true" aria-label="Carregando etiquetas">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-20 rounded-lg bg-slate-100 animate-pulse border border-slate-200"
            />
          ))}
        </div>
      ) : labels.length === 0 ? (
        <div className="py-14 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-4">
            <ImageIcon className="w-6 h-6 text-slate-500" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-900 mb-1">
            Nenhuma etiqueta salva em {formatDateBr(selectedDate)}
          </h2>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            Fotografe uma etiqueta para leitura automática ou adicione o número da carga manualmente para montar a ordem do dia.
          </p>
          <button
            type="button"
            onClick={onAddLabel}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold bg-yellow-400 hover:bg-yellow-300 text-slate-900 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Adicionar Primeira Etiqueta
          </button>
        </div>
      ) : filteredLabels.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm text-slate-600 mb-3">
            Nenhuma etiqueta encontrada para &ldquo;{searchTerm}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            className="px-4 py-2 text-sm font-medium text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Limpar busca
          </button>
        </div>
      ) : (
        <ol className="divide-y divide-slate-200 mt-1" data-testid="label-list">
          {filteredLabels.map((label, filteredIdx) => {
            const realIndex = labels.findIndex((item) => item.id === label.id);
            const photoSrc = photoMap[label.id] || label.bundledPhotoPath || '';
            const metaParts = [label.loja, label.setor, label.labelTimestamp].filter(Boolean);

            return (
              <li
                key={label.id}
                data-testid={`label-row-${label.orderIndex}`}
                className="py-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-lg bg-slate-900 text-yellow-400 font-mono text-sm font-bold tabular-nums flex items-center justify-center shrink-0"
                      aria-label={`Ordem ${label.orderIndex}`}
                    >
                      {label.orderIndex}º
                    </div>

                    {photoSrc ? (
                      <button
                        type="button"
                        onClick={() => onInspectPhoto(label, photoSrc)}
                        aria-label={`Ampliar foto da etiqueta ${label.cargaNumber}`}
                        className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-slate-900"
                      >
                        <img
                          src={photoSrc}
                          alt={`Foto da etiqueta ${label.cargaNumber}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ) : null}

                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="font-mono text-lg font-bold text-slate-900 tracking-tight tabular-nums">
                          {label.cargaNumber}
                        </span>
                        {label.empresa ? (
                          <span className="text-xs text-slate-500 truncate max-w-[220px]">
                            {label.empresa}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-sm text-slate-600 mt-0.5 break-words">
                        {metaParts.length > 0 ? metaParts.join(' · ') : 'Sem detalhes adicionais'}
                      </p>
                      {label.notes ? (
                        <p className="text-xs text-slate-500 mt-1 break-words">{label.notes}</p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5">
                  {!isSearching ? (
                    <>
                      <button
                        type="button"
                        disabled={realIndex <= 0}
                        onClick={() => onMoveLabel(realIndex, realIndex - 1)}
                        aria-label={`Mover ${label.cargaNumber} para cima`}
                        title="Subir na ordem"
                        className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={realIndex >= labels.length - 1}
                        onClick={() => onMoveLabel(realIndex, realIndex + 1)}
                        aria-label={`Mover ${label.cargaNumber} para baixo`}
                        title="Descer na ordem"
                        className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400 mr-2 tabular-nums">
                      #{filteredIdx + 1}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditLabel(label)}
                    aria-label={`Editar ${label.cargaNumber}`}
                    title="Editar etiqueta"
                    className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLabel(label)}
                    aria-label={`Excluir ${label.cargaNumber}`}
                    title="Excluir etiqueta"
                    className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
