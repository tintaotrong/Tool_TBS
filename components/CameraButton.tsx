
import React from 'react';
import { Camera } from 'lucide-react';

/** Opens the rear camera on phones and tablets; hidden on devices with a mouse. */
const CameraButton: React.FC<{ label: string; onFiles: (files: File[]) => void }> = ({ label, onFiles }) => (
  <label className="[@media(pointer:fine)]:hidden w-full h-14 rounded-2xl bg-primary-900 text-white font-black text-sm uppercase flex items-center justify-center gap-3 cursor-pointer">
    <input
      type="file"
      accept="image/*"
      capture="environment"
      className="sr-only"
      onChange={e => {
        if (e.target.files?.length) onFiles(Array.from(e.target.files as FileList));
        e.target.value = '';
      }}
    />
    <Camera size={22} /> {label}
  </label>
);

export default CameraButton;
