import React, { useRef, useState } from 'react';
import { GridType, SceneMap } from '../types/vtt';
import { processUploadedImage } from '../utils/imageUpload';
import { Upload, X, Trash2, Image as ImageIcon } from 'lucide-react';

interface SceneManagerModalProps {
  mode: 'create' | 'edit';
  initialScene?: SceneMap;
  canDelete: boolean;
  onSave: (sceneData: Omit<SceneMap, 'tokens' | 'id'> & { id?: string }) => void;
  onDelete?: (sceneId: string) => void;
  onClose: () => void;
}

export const SceneManagerModal: React.FC<SceneManagerModalProps> = ({
  mode,
  initialScene,
  canDelete,
  onSave,
  onDelete,
  onClose,
}) => {
  const [nome, setNome] = useState(initialScene?.nome ?? 'Novo Cenário');
  const [descricao, setDescricao] = useState(initialScene?.descricao ?? '');
  const [imagemUrl, setImagemUrl] = useState(initialScene?.imagemUrl ?? '');
  const [larguraPx, setLarguraPx] = useState(initialScene?.larguraPx ?? 1408);
  const [alturaPx, setAlturaPx] = useState(initialScene?.alturaPx ?? 768);
  const [gridType, setGridType] = useState<GridType>(initialScene?.gridType ?? 'square');
  const [gridSizePx, setGridSizePx] = useState(initialScene?.gridSizePx ?? 64);
  const [gridColor, setGridColor] = useState(initialScene?.gridColor ?? '#e2c07d');
  const [gridOpacity, setGridOpacity] = useState(initialScene?.gridOpacity ?? 0.25);
  const [gridVisible, setGridVisible] = useState(initialScene?.gridVisible ?? true);
  const [snapToGrid, setSnapToGrid] = useState(initialScene?.snapToGrid ?? true);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const result = await processUploadedImage(file, 1800, 0.85);
      setImagemUrl(result.dataUrl);
      setLarguraPx(result.width);
      setAlturaPx(result.height);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao carregar imagem do mapa.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    onSave({
      id: initialScene?.id,
      nome: nome.trim(),
      descricao: descricao.trim(),
      imagemUrl,
      larguraPx: Math.max(400, Number(larguraPx) || 1408),
      alturaPx: Math.max(300, Number(alturaPx) || 768),
      gridType,
      gridVisible,
      gridSizePx: Math.min(160, Math.max(24, Number(gridSizePx) || 64)),
      gridColor,
      gridOpacity,
      snapToGrid,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#141A26] border border-[#2A3446] rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#1B2332] border-b border-[#2A3446]">
          <h2 className="font-display text-base font-bold text-[#F3EFE6]">
            {mode === 'create' ? 'Criar Novo Mapa / Cena' : 'Configurações do Mapa'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Nome da Cena</label>
            <input
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Salão do Trono Sombrio"
              className="w-full px-3 py-2 text-sm bg-[#0E131D] border border-[#2A3446] rounded-md text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Descrição</label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Notas rápidas sobre o ambiente ou encontro"
              className="w-full px-3 py-2 text-sm bg-[#0E131D] border border-[#2A3446] rounded-md text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Background image upload */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Imagem de Fundo do Mapa (PNG, JPG ou WEBP)
            </label>
            <div className="flex items-center gap-3">
              <div className="w-28 h-16 rounded border border-[#2A3446] bg-[#0B0F17] overflow-hidden flex items-center justify-center shrink-0">
                {imagemUrl ? (
                  <img
                    src={imagemUrl}
                    alt="Pré-visualização do mapa"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <ImageIcon className="w-6 h-6 text-slate-600" />
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white rounded-md transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Processando...' : 'Carregar Imagem'}
                  </button>
                  {imagemUrl && (
                    <button
                      type="button"
                      onClick={() => setImagemUrl('')}
                      className="px-2.5 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
                    >
                      Usar Fundo Neutro
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Armazenada localmente no arquivo da campanha (.json).
                </p>
              </div>
            </div>
            {uploadError && (
              <p className="text-xs text-red-400 mt-1.5">{uploadError}</p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Largura (px)</label>
              <input
                type="number"
                min={400}
                max={4000}
                value={larguraPx}
                onChange={(e) => setLarguraPx(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm font-mono-tabular bg-[#0E131D] border border-[#2A3446] rounded-md text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Altura (px)</label>
              <input
                type="number"
                min={300}
                max={4000}
                value={alturaPx}
                onChange={(e) => setAlturaPx(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm font-mono-tabular bg-[#0E131D] border border-[#2A3446] rounded-md text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Tipo de Grade</label>
              <select
                value={gridType}
                onChange={(e) => setGridType(e.target.value as GridType)}
                className="w-full px-3 py-1.5 text-sm bg-[#0E131D] border border-[#2A3446] rounded-md text-slate-100"
              >
                <option value="square">Quadrada</option>
                <option value="hex">Hexagonal</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Célula ({gridSizePx}px)
              </label>
              <input
                type="range"
                min={32}
                max={128}
                step={4}
                value={gridSizePx}
                onChange={(e) => setGridSizePx(Number(e.target.value))}
                className="w-full accent-amber-500 mt-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Opacidade ({Math.round(gridOpacity * 100)}%)
              </label>
              <input
                type="range"
                min={0.05}
                max={0.75}
                step={0.05}
                value={gridOpacity}
                onChange={(e) => setGridOpacity(Number(e.target.value))}
                className="w-full accent-amber-500 mt-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Cor da Grade</label>
              <input
                type="color"
                value={gridColor}
                onChange={(e) => setGridColor(e.target.value)}
                className="w-full h-9 p-0.5 bg-[#0E131D] border border-[#2A3446] rounded-md cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={gridVisible}
                onChange={(e) => setGridVisible(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              Mostrar Grade
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={snapToGrid}
                onChange={(e) => setSnapToGrid(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              Alinhar Tokens à Grade
            </label>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#2A3446]">
            {mode === 'edit' && canDelete && initialScene && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(initialScene.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-300 hover:text-red-200 hover:bg-red-950/60 rounded-md transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir Mapa
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-md transition-colors"
              >
                {mode === 'create' ? 'Criar Mapa' : 'Salvar Alterações'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
