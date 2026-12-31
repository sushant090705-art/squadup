import { useRef, useState } from 'react';
import { Camera, LoaderCircle, Trash2 } from 'lucide-react';

import Avatar from './Avatar';
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_MB } from '../../services/uploadService';

// Shows the current image and lets the user change or remove it.
// onUpload(file) and onRemove() must return promises.
function ImageUploadControl({
  src,
  name,
  shape = 'circle',
  size = 96,
  onUpload,
  onRemove,
  uploadLabel = 'Upload photo',
  changeLabel = 'Change photo',
}) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ACCEPTED_IMAGE_TYPES.split(',').includes(file.type)) {
      setError('Use a JPG, PNG or WEBP image.');
      return;
    }

    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(`Image must be ${MAX_IMAGE_MB} MB or smaller.`);
      return;
    }

    setError('');
    setBusy('upload');
    try {
      await onUpload(file);
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setBusy('');
    }
  }

  async function handleRemove() {
    setError('');
    setBusy('remove');
    try {
      await onRemove();
    } catch (err) {
      setError(err.message || 'Could not remove the image.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Avatar
          src={src}
          name={name}
          size={size}
          shape={shape}
          maxInitials={shape === 'circle' ? 2 : 3}
          className="border-2 border-white/30 shadow-lg shadow-purple-950/50"
        />
        {busy === 'upload' && (
          <div className={`absolute inset-0 flex items-center justify-center bg-black/55 ${shape === 'circle' ? 'rounded-full' : 'rounded-2xl'}`}>
            <LoaderCircle className="animate-spin text-white" size={22} />
          </div>
        )}
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-purple-500 disabled:opacity-50"
          >
            <Camera size={14} />
            {busy === 'upload' ? 'Uploading...' : src ? changeLabel : uploadLabel}
          </button>
          {src && onRemove && (
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={handleRemove}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
            >
              {busy === 'remove' ? <LoaderCircle className="animate-spin" size={14} /> : <Trash2 size={14} />}
              Remove
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-gray-400">JPG, PNG or WEBP · max {MAX_IMAGE_MB} MB</p>
        {error && <p className="mt-1 text-xs text-red-300">{error}</p>}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        onChange={handleFile}
        className="hidden"
      />
    </div>
  );
}

export default ImageUploadControl;
