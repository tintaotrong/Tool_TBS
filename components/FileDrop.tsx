import React, { useState } from 'react';

interface Props {
  accept: string;
  onFiles: (files: File[]) => void;
  className?: string;
  children: React.ReactNode;
}

const matches = (file: File, accept: string) =>
  accept.split(',').some(rule =>
    rule.startsWith('.')
      ? file.name.toLowerCase().endsWith(rule)
      : rule.endsWith('/*') ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule);

const FileDrop: React.FC<Props> = ({ accept, onFiles, className = '', children }) => {
  const [isOver, setIsOver] = useState(false);

  return (
    <label
      className={`block cursor-pointer ${className} ${isOver ? 'ring-4 ring-primary-300' : ''}`}
      onDragOver={e => { e.preventDefault(); setIsOver(true); }}
      onDragLeave={() => setIsOver(false)}
      onDrop={e => {
        e.preventDefault();
        setIsOver(false);
        const files = Array.from(e.dataTransfer.files as FileList).filter(file => matches(file, accept));
        if (files.length) onFiles(files);
      }}
    >
      <input
        type="file"
        multiple
        accept={accept}
        className="sr-only"
        onChange={e => {
          if (e.target.files?.length) onFiles(Array.from(e.target.files as FileList));
          e.target.value = '';
        }}
      />
      {children}
    </label>
  );
};

export default FileDrop;
