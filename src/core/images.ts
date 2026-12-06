import { db, newId } from './db';

/**
 * Redimensionne une image (côté le plus long ≤ maxSize) avant stockage.
 * Les PNG gardent leur transparence (utile pour les stickers) ; le reste passe en JPEG.
 */
export async function resizeImage(file: Blob, maxSize = 1024, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("Impossible de traiter l'image.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Impossible de traiter l'image."))), type, quality),
  );
}

/** Enregistre un fichier localement et renvoie son identifiant. Les images sont réduites. */
export async function saveFile(file: File | Blob, name?: string): Promise<string> {
  const isImage = file.type.startsWith('image/') && file.type !== 'image/svg+xml';
  const blob = isImage ? await resizeImage(file) : file;
  const id = newId();
  await db.files.add({
    id,
    blob,
    type: blob.type,
    name: name ?? (file instanceof File ? file.name : undefined),
    createdAt: new Date().toISOString(),
  });
  return id;
}

export async function deleteFile(id: string): Promise<void> {
  await db.files.delete(id);
}
