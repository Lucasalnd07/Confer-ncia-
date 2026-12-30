import React from 'react';
import { Calendar } from 'lucide-react';
import type { DateSummary } from '../types/label';
import { formatDateBr, getDateWeekdayPt } from '../utils/labelLogic';

interface DateSidebarProps {
  selectedDate: string;
  dateSummaries: DateSummary[];
  onSelectDate: (dateKey: string) => void;
}

export const DateSidebar: React.FC<DateSidebarProps> = ({
  selectedDate,
  dateSummaries,
  onSelectDate,
}) => {
  return (
    <aside className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 h-fit">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className="text-sm font-bold text-slate-900 tracking-tight">Etiquetas por Data</h2>
        <Calendar className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
      </div>

      <div className="mb-5">
        <label
          htmlFor="date-picker-input"
          className="block text-xs font-medium text-slate-600 mb-1.5"
        >
          Escolher data
        </label>
        <input
          id="date-picker-input"
          type="date"
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) {
              onSelectDate(e.target.value);
            }
          }}
          className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
        />
      </div>

      <div>
        <div className="text-xs font-medium text-slate-500 mb-2">Datas registradas</div>
        <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0">
          {dateSummaries.map((summary) => {
            const isSelected = summary.dateKey === selectedDate;
            const weekday = getDateWeekdayPt(summary.dateKey);
            return (
              <button
                key={summary.dateKey}
                type="button"
                onClick={() => onSelectDate(summary.dateKey)}
                aria-current={isSelected ? 'date' : undefined}
                className={`min-w-[154px] lg:min-w-0 w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-sm font-semibold tabular-nums whitespace-nowrap">
                    {formatDateBr(summary.dateKey)}
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums whitespace-nowrap ${
                      isSelected ? 'text-yellow-300 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {summary.count} {summary.count === 1 ? 'etiqueta' : 'etiquetas'}
                  </span>
                </div>
                <div
                  className={`text-xs mt-0.5 truncate ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {weekday}
                  {summary.loadsPreview.length > 0
                    ? ` · ${summary.loadsPreview.join(', ')}`
                    : ''}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
