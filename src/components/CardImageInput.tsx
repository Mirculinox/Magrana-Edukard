import React, { useRef, useState } from 'react';
import { Upload, X, Sparkles, Check } from 'lucide-react';
import { compressImageToDataUrl } from '../utils/imageHelpers';

interface CardImageInputProps {
  value: string;
  onChange: (nextUrl: string) => void;
  cardTitle?: string;
  cardSummary?: string;
  customImagePrompt?: string;
  compact?: boolean;
}

export function buildCardImagePrompt(title?: string, summary?: string, custom?: string): string {
  const cleanTitle = (title || 'Concepto educativo').trim();
  const cleanSummary = (summary || '').trim();
  const subjectDesc =
    custom && custom.trim()
      ? custom.trim()
      : `Ilustración artística estilo carta coleccionable TCG (como Hearthstone o Magic) que represente visualmente "${cleanTitle}"${
          cleanSummary ? ` (${cleanSummary})` : ''
        }`;
  return `DIBUJA Y GENERA DIRECTAMENTE ESTA IMAGEN AHORA usando tu herramienta de generación de imágenes (NO me respondas con texto, NO me escribas otro prompt, genera y muéstrame la imagen directamente):
${subjectDesc}. Formato horizontal 3:2, composición centrada, colores vibrantes e iluminación épica, SIN texto, SIN letras, SIN números y SIN marcos.`;
}

export default function CardImageInput({
  value,
  onChange,
  cardTitle,
  cardSummary,
  customImagePrompt,
  compact = false,
}: CardImageInputProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handleFile = async (blob: Blob) => {
    setBusy(true);
    try {
      const dataUrl = await compressImageToDataUrl(blob);
      onChange(dataUrl);
    } catch {
      alert('No se pudo procesar la imagen.');
    } finally {
      setBusy(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((it) => it.type.startsWith('image/'));
    if (imgItem) {
      e.preventDefault();
      const file = imgItem.getAsFile();
      if (file) await handleFile(file);
    }
  };

  const handleCopyPrompt = async () => {
    const prompt = buildCardImagePrompt(cardTitle, cardSummary, customImagePrompt);
    await navigator.clipboard.writeText(prompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <input
        type="text"
        value={value.startsWith('data:image/') ? '' : value}
        onChange={(e) => onChange(e.target.value)}
        onPaste={handlePaste}
        placeholder={
          value.startsWith('data:image/')
            ? '✓ Imagen pegada (Ctrl+V para cambiar)'
            : compact
            ? 'Pega imagen (Ctrl+V) o URL'
            : 'Pega imagen con Ctrl+V o pega URL (opcional)'
        }
        className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg magrana-input text-xs"
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) await handleFile(f);
          e.target.value = '';
        }}
      />
      {(cardTitle || customImagePrompt) && (
        <button
          type="button"
          onClick={handleCopyPrompt}
          className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          title="Copia un prompt listo para generar la imagen en ChatGPT o Gemini y luego pegarla aquí con Ctrl+V"
        >
          {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{copiedPrompt ? '¡Copiado!' : 'Generar img'}</span>
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        className="px-2.5 py-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
        title="Subir imagen desde tu equipo"
      >
        <Upload className="w-3.5 h-3.5" />
        <span>{busy ? '...' : 'Subir'}</span>
      </button>
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer shrink-0"
          title="Quitar imagen"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
