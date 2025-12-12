
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/


import React, { useState, useEffect, useRef } from 'react';
import { AppState, SavedModel, VoxelData, EditorTool } from '../types';
import { Box, Bird, Cat, Rabbit, Users, Code2, Wand2, Hammer, FolderOpen, ChevronUp, FileJson, History, Play, Pause, Info, Wrench, Loader2, Pencil, Eraser, Pipette, Edit2, Check } from 'lucide-react';

interface UIOverlayProps {
  voxelCount: number;
  appState: AppState;
  currentBaseModel: string;
  customBuilds: SavedModel[];
  customRebuilds: SavedModel[];
  isAutoRotate: boolean;
  isInfoVisible: boolean;
  isGenerating: boolean;
  currentTool: EditorTool;
  currentColor: string;
  onDismantle: () => void;
  onRebuild: (type: 'Eagle' | 'Cat' | 'Rabbit' | 'Twins') => void;
  onNewScene: (type: 'Eagle') => void;
  onSelectCustomBuild: (model: SavedModel) => void;
  onSelectCustomRebuild: (model: SavedModel) => void;
  onPromptCreate: () => void;
  onPromptMorph: () => void;
  onShowJson: () => void;
  onImportJson: () => void;
  onToggleRotation: () => void;
  onToggleInfo: () => void;
  onToggleEditor: () => void;
  onSetTool: (tool: EditorTool) => void;
  onSetColor: (color: string) => void;
}

const PALETTE = [
  '#EF4444', '#F97316', '#F59E0B', '#10B981', 
  '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', 
  '#FFFFFF', '#4B5563', '#1F2937', '#78350F'
];

const LOADING_MESSAGES = [
    "Sculpture des voxels...",
    "Design de la structure...",
    "Calcul de la physique...",
    "Mélange des couleurs...",
    "Assemblage géométrique...",
    "Polissage final..."
];

export const UIOverlay: React.FC<UIOverlayProps> = ({
  voxelCount,
  appState,
  currentBaseModel,
  customBuilds,
  customRebuilds,
  isAutoRotate,
  isInfoVisible,
  isGenerating,
  currentTool,
  currentColor,
  onDismantle,
  onRebuild,
  onNewScene,
  onSelectCustomBuild,
  onSelectCustomRebuild,
  onPromptCreate,
  onPromptMorph,
  onShowJson,
  onImportJson,
  onToggleRotation,
  onToggleInfo,
  onToggleEditor,
  onSetTool,
  onSetColor
}) => {
  const isStable = appState === AppState.STABLE;
  const isDismantling = appState === AppState.DISMANTLING;
  const isEditing = appState === AppState.EDITING;
  
  const [loadingMsgIndex, setLoadingMsgIndex] = useState(0);

  useEffect(() => {
    if (isGenerating) {
        const interval = setInterval(() => {
            setLoadingMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
        }, 2000);
        return () => clearInterval(interval);
    }
  }, [isGenerating]);
  
  const isEagle = currentBaseModel === 'Eagle';

  return (
    <div className="absolute top-0 left-0 w-full h-full pointer-events-none select-none">
      
      {/* --- Top Bar --- */}
      <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
        <div className="pointer-events-auto flex flex-col gap-2">
            <DropdownMenu 
                icon={<FolderOpen size={20} />}
                label="Modèles"
                color="indigo"
            >
                <div className="px-2 py-1 text-xs font-bold text-slate-400 uppercase tracking-wider">PRÉDÉFINIS</div>
                <DropdownItem onClick={() => onNewScene('Eagle')} icon={<Bird size={16}/>} label="Aigle Royal" />
                <DropdownItem onClick={onPromptCreate} icon={<Wand2 size={16}/>} label="Générer par IA" highlight />
                <div className="h-px bg-slate-100 my-1" />
                
                {customBuilds.length > 0 && (
                    <>
                        <div className="px-2 py-1 text-xs font-bold text-slate-400 uppercase tracking-wider">MES CRÉATIONS</div>
                        {customBuilds.map((model, idx) => (
                            <DropdownItem 
                                key={`build-${idx}`} 
                                onClick={() => onSelectCustomBuild(model)} 
                                icon={<History size={16}/>} 
                                label={model.name} 
                                truncate
                            />
                        ))}
                        <div className="h-px bg-slate-100 my-1" />
                    </>
                )}

                <DropdownItem onClick={onImportJson} icon={<FileJson size={16}/>} label="Importer JSON" />
            </DropdownMenu>

            <div className="flex items-center gap-3 px-4 py-2 bg-white/90 backdrop-blur-sm shadow-sm rounded-xl border border-slate-200 text-slate-500 font-bold w-fit mt-2">
                <div className="bg-blue-100 p-1.5 rounded-lg text-blue-600">
                    <Box size={16} strokeWidth={3} />
                </div>
                <div className="flex flex-col leading-none">
                    <span className="text-[10px] uppercase tracking-wider opacity-60">Blocs</span>
                    <span className="text-lg text-slate-800 font-extrabold font-mono">{voxelCount}</span>
                </div>
            </div>
        </div>

        <div className="pointer-events-auto flex gap-2">
            <TactileButton
                onClick={onToggleEditor}
                color={isEditing ? 'amber' : 'slate'}
                icon={isEditing ? <Check size={18} strokeWidth={3} /> : <Edit2 size={18} strokeWidth={2.5} />}
                label={isEditing ? "Valider" : "Éditer"}
                compact={isEditing}
            />
            {!isEditing && (
              <>
                <TactileButton
                    onClick={onToggleInfo}
                    color={isInfoVisible ? 'indigo' : 'slate'}
                    icon={<Info size={18} strokeWidth={2.5} />}
                    label="Info"
                    compact
                />
                <TactileButton
                    onClick={onToggleRotation}
                    color={isAutoRotate ? 'sky' : 'slate'}
                    icon={isAutoRotate ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                    label={isAutoRotate ? "Pause" : "Play"}
                    compact
                />
                <TactileButton
                    onClick={onShowJson}
                    color="slate"
                    icon={<Code2 size={18} strokeWidth={2.5} />}
                    label="Partager"
                />
              </>
            )}
        </div>
      </div>

      {/* --- Side Editor Panel --- */}
      {isEditing && (
        <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-auto flex flex-col gap-4 animate-in slide-in-from-left-10 fade-in duration-300">
          <div className="bg-white/90 backdrop-blur-md p-3 rounded-2xl shadow-xl border border-slate-200 flex flex-col gap-2">
            <ToolButton 
              active={currentTool === EditorTool.BUILD} 
              onClick={() => onSetTool(EditorTool.BUILD)} 
              icon={<Pencil size={20} />} 
              label="Ajouter" 
              color="blue"
            />
            <ToolButton 
              active={currentTool === EditorTool.PAINT} 
              onClick={() => onSetTool(EditorTool.PAINT)} 
              icon={<Pipette size={20} />} 
              label="Peindre" 
              color="indigo"
            />
            <ToolButton 
              active={currentTool === EditorTool.ERASE} 
              onClick={() => onSetTool(EditorTool.ERASE)} 
              icon={<Eraser size={20} />} 
              label="Effacer" 
              color="rose"
            />
          </div>

          <div className="bg-white/90 backdrop-blur-md p-3 rounded-2xl shadow-xl border border-slate-200 grid grid-cols-2 gap-2 w-24">
            {PALETTE.map(color => (
              <button
                key={color}
                onClick={() => onSetColor(color)}
                className={`w-8 h-8 rounded-lg transition-transform active:scale-90 border-2 ${currentColor === color ? 'border-slate-800 scale-110 shadow-md' : 'border-transparent'}`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>
      )}

      {/* --- Loading Indicator --- */}
      {isGenerating && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 animate-in fade-in zoom-in duration-300">
              <div className="bg-white/90 backdrop-blur-md border-2 border-indigo-100 px-8 py-6 rounded-3xl shadow-2xl flex flex-col items-center gap-4 min-w-[280px]">
                  <div className="relative">
                      <div className="absolute inset-0 bg-indigo-200 rounded-full animate-ping opacity-20"></div>
                      <Loader2 size={48} className="text-indigo-500 animate-spin" />
                  </div>
                  <div className="text-center">
                      <h3 className="text-lg font-extrabold text-slate-800">Gemini sculpte...</h3>
                      <p className="text-slate-500 font-bold text-sm transition-all duration-300">
                          {LOADING_MESSAGES[loadingMsgIndex]}
                      </p>
                  </div>
              </div>
          </div>
      )}

      {/* --- Bottom Control Center --- */}
      {!isEditing && (
        <div className="absolute bottom-8 left-0 w-full flex justify-center items-end pointer-events-none">
          <div className="pointer-events-auto transition-all duration-500 ease-in-out transform">
              {isStable && (
                   <div className="animate-in slide-in-from-bottom-10 fade-in duration-300">
                       <BigActionButton 
                          onClick={onDismantle} 
                          icon={<Hammer size={32} strokeWidth={2.5} />} 
                          label="BRISER" 
                          color="rose" 
                       />
                   </div>
              )}

              {isDismantling && !isGenerating && (
                  <div className="flex items-end gap-4 animate-in slide-in-from-bottom-10 fade-in duration-300">
                       <DropdownMenu 
                          icon={<Wrench size={24} />}
                          label="Reconstruire"
                          color="emerald"
                          direction="up"
                          big
                       >
                          <div className="px-2 py-1 text-xs font-bold text-slate-400 uppercase tracking-wider">MODÈLES</div>
                          {isEagle && (
                              <>
                                  <DropdownItem onClick={() => onRebuild('Cat')} icon={<Cat size={18}/>} label="Chat" />
                                  <DropdownItem onClick={() => onRebuild('Rabbit')} icon={<Rabbit size={18}/>} label="Lapin" />
                                  <DropdownItem onClick={() => onRebuild('Twins')} icon={<Users size={18}/>} label="Jumeaux" />
                                  <div className="h-px bg-slate-100 my-1" />
                              </>
                          )}

                          {customRebuilds.length > 0 && (
                              <>
                                  <div className="px-2 py-1 text-xs font-bold text-slate-400 uppercase tracking-wider">HISTORIQUE IA</div>
                                  {customRebuilds.map((model, idx) => (
                                      <DropdownItem 
                                          key={`rebuild-${idx}`} 
                                          onClick={() => onSelectCustomRebuild(model)} 
                                          icon={<History size={18}/>} 
                                          label={model.name}
                                          truncate 
                                      />
                                  ))}
                                  <div className="h-px bg-slate-100 my-1" />
                              </>
                          )}

                          <DropdownItem onClick={onPromptMorph} icon={<Wand2 size={18}/>} label="Métamorphose par IA" highlight />
                       </DropdownMenu>
                  </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
};

// --- Sub-components ---

const ToolButton: React.FC<{ active: boolean, onClick: () => void, icon: React.ReactNode, label: string, color: string }> = ({ active, onClick, icon, label, color }) => {
  const colorMap: Record<string, string> = {
    blue: active ? 'bg-blue-500 text-white shadow-blue-200' : 'text-slate-500 hover:bg-blue-50',
    indigo: active ? 'bg-indigo-500 text-white shadow-indigo-200' : 'text-slate-500 hover:bg-indigo-50',
    rose: active ? 'bg-rose-500 text-white shadow-rose-200' : 'text-slate-500 hover:bg-rose-50'
  };

  return (
    <button
      onClick={onClick}
      className={`p-3 rounded-xl transition-all flex flex-col items-center gap-1 group ${colorMap[color] || ''} ${active ? 'shadow-lg scale-110' : 'active:scale-95'}`}
      title={label}
    >
      {icon}
      <span className="text-[9px] font-bold uppercase">{label}</span>
    </button>
  );
};

interface TactileButtonProps {
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  color: 'slate' | 'rose' | 'sky' | 'emerald' | 'amber' | 'indigo';
  compact?: boolean;
}

const TactileButton: React.FC<TactileButtonProps> = ({ onClick, disabled, icon, label, color, compact }) => {
  const colorStyles = {
    slate:   'bg-slate-200 text-slate-600 shadow-slate-300 hover:bg-slate-300',
    rose:    'bg-rose-500 text-white shadow-rose-700 hover:bg-rose-600',
    sky:     'bg-sky-500 text-white shadow-sky-700 hover:bg-sky-600',
    emerald: 'bg-emerald-500 text-white shadow-emerald-700 hover:bg-emerald-600',
    amber:   'bg-amber-400 text-amber-900 shadow-amber-600 hover:bg-amber-500',
    indigo:  'bg-indigo-500 text-white shadow-indigo-700 hover:bg-indigo-600',
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        group relative flex items-center justify-center gap-2 rounded-xl font-bold text-sm transition-all duration-100
        border-b-[4px] active:border-b-0 active:translate-y-[4px]
        ${compact ? 'p-2.5' : 'px-4 py-3'}
        ${disabled 
          ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed shadow-none' 
          : `${colorStyles[color]} border-black/20 shadow-lg`}
      `}
    >
      {icon}
      {!compact && <span>{label}</span>}
    </button>
  );
};

const BigActionButton: React.FC<{onClick: () => void, icon: React.ReactNode, label: string, color: 'rose'}> = ({ onClick, icon, label, color }) => {
    return (
        <button 
            onClick={onClick}
            className="group relative flex flex-col items-center justify-center w-32 h-32 rounded-3xl bg-rose-500 hover:bg-rose-600 text-white shadow-xl shadow-rose-900/30 border-b-[8px] border-rose-800 active:border-b-0 active:translate-y-[8px] transition-all duration-150"
        >
            <div className="mb-2">{icon}</div>
            <div className="text-sm font-black tracking-wider">{label}</div>
        </button>
    )
}

interface DropdownProps {
    icon: React.ReactNode;
    label: string;
    children: React.ReactNode;
    color: 'indigo' | 'emerald';
    direction?: 'up' | 'down';
    big?: boolean;
}

const DropdownMenu: React.FC<DropdownProps> = ({ icon, label, children, color, direction = 'down', big }) => {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const bgClass = color === 'indigo' ? 'bg-indigo-500 hover:bg-indigo-600 border-indigo-800' : 'bg-emerald-500 hover:bg-emerald-600 border-emerald-800';

    return (
        <div className="relative" ref={menuRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className={`
                    flex items-center gap-2 font-bold text-white shadow-lg rounded-2xl transition-all active:scale-95
                    ${bgClass}
                    ${big ? 'px-8 py-4 text-lg border-b-[6px] active:border-b-0 active:translate-y-[6px]' : 'px-4 py-3 text-sm border-b-[4px] active:border-b-0 active:translate-y-[4px]'}
                `}
            >
                {icon}
                {label}
                <ChevronUp size={16} className={`transition-transform duration-300 ${isOpen ? 'rotate-180' : ''} ${direction === 'down' ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className={`
                    absolute left-0 ${direction === 'up' ? 'bottom-full mb-3' : 'top-full mt-3'} 
                    w-56 max-h-[60vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border-2 border-slate-100 p-2 flex flex-col gap-1 animate-in fade-in zoom-in duration-200 z-50
                `}>
                    {children}
                </div>
            )}
        </div>
    )
}

const DropdownItem: React.FC<{ onClick: () => void, icon: React.ReactNode, label: string, highlight?: boolean, truncate?: boolean }> = ({ onClick, icon, label, highlight, truncate }) => {
    return (
        <button 
            onClick={onClick}
            className={`
                w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-bold transition-colors text-left
                ${highlight 
                    ? 'bg-gradient-to-r from-sky-50 to-blue-50 text-sky-600 hover:from-sky-100 hover:to-blue-100' 
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}
            `}
        >
            <div className="shrink-0">{icon}</div>
            <span className={truncate ? "truncate w-full" : ""}>{label}</span>
        </button>
    )
}
