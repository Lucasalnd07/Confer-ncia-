import React from 'react';
import { ArrowRight, Calendar } from 'lucide-react';
import type { DateSummary } from '../types/label';
import { formatDateBr, getDateWeekdayPt } from '../utils/labelLogic';

interface DatesArchiveViewProps {
  selectedDate: string;
  dateSummaries: DateSummary[];
  onOpenDate: (dateKey: string) => void;
}

export const DatesArchiveView: React.FC<DatesArchiveViewProps> = ({
  selectedDate,
  dateSummaries,
  onOpenDate,
}) => {
  return (
    <section
      aria-label="Histórico de conferências por data"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Histórico de Etiquetas por Data
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Selecione qualquer data para revisar a ordem das cargas ou reenviar a imagem no WhatsApp.
          </p>
        </div>
        <Calendar className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
      </div>

      <div className="divide-y divide-slate-200 mt-2">
        {dateSummaries.map((day) => {
          const isCurrent = day.dateKey === selectedDate;
          return (
            <div
              key={day.dateKey}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {formatDateBr(day.dateKey)}
                  </span>
                  <span className="text-xs text-slate-500">
                    {getDateWeekdayPt(day.dateKey)}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-0.5">
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {day.count}
                  </span>{' '}
                  {day.count === 1 ? 'etiqueta conferida' : 'etiquetas conferidas'}
                  {day.loadsPreview.length > 0
                    ? ` · Ordem inicial: ${day.loadsPreview.join(', ')}`
                    : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onOpenDate(day.dateKey)}
                className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-sm font-semibold rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  isCurrent
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-300 text-slate-900 hover:bg-slate-50'
                }`}
              >
                {isCurrent ? 'Data aberta' : 'Abrir conferência'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
