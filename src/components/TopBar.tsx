import React from 'react';
import { Plus } from 'lucide-react';

export type ActiveTab = 'conferencia' | 'whatsapp' | 'historico';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onNewLabel: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeTab, onSelectTab, onNewLabel }) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
        <a
          href="#topo"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('conferencia');
          }}
          className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          ConfereCarga
        </a>

        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onSelectTab('conferencia')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'conferencia'
                ? 'text-slate-900 font-semibold border-b-2 border-amber-500'
                : 'hover:text-slate-900'
            }`}
          >
            Conferência
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('whatsapp')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'whatsapp'
                ? 'text-slate-900 font-semibold border-b-2 border-amber-500'
                : 'hover:text-slate-900'
            }`}
          >
            Envio WhatsApp
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('historico')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'historico'
                ? 'text-slate-900 font-semibold border-b-2 border-amber-500'
                : 'hover:text-slate-900'
            }`}
          >
            Datas Salvas
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewLabel}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Nova Etiqueta
          </button>
        </div>
      </div>
    </header>
  );
};
