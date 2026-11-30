import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { compressImageToDataUrl } from '../utils/imageHelpers';

interface CardImageInputProps {
  value: string;
  onChange: (nextUrl: string) => void;
}

export default function CardImageInput({ value, onChange }: CardImageInputProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        value={value.startsWith('data:image/') ? '' : value}
        onChange={(e) => onChange(e.target.value)}
        onPaste={handlePaste}
        placeholder={
          value.startsWith('data:image/')
            ? '✓ Imagen cargada (pega otra con Ctrl+V o sube archivo)'
            : 'Pega imagen (Ctrl+V) o URL de imagen (opcional)'
        }
        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg magrana-input text-xs"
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
