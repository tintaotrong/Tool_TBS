export const downloadFile = (name: string, content: string, mimeType: string) => {
  const url = URL.createObjectURL(new Blob(['\ufeff', content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

export const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const wrapOfficeHtml = (body: string) =>
  `<html><head><meta charset="utf-8"></head><body>${body}</body></html>`;

export const baseName = (fileName: string) => fileName.replace(/\.[^.]+$/, '');
