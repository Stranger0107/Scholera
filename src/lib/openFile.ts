import { getBlob } from '../store/blobs';
import type { CourseFile } from '../types';

/** Opens a stored file. Seeded demo files have no bytes, so they get a small placeholder. */
export async function openFile(file: CourseFile) {
  let blob: Blob | undefined;
  try {
    blob = await getBlob(file.id);
  } catch {
    blob = undefined;
  }
  if (!blob) {
    blob = new Blob(
      [`${file.name}\n\nThis file is part of the Scholera prototype's sample data, so it has no real contents.\nFiles you upload yourself open with their real contents.\n`],
      { type: 'text/plain' },
    );
  }
  const url = URL.createObjectURL(blob);
  const viewable = blob.type === 'application/pdf' || blob.type.startsWith('image/') || blob.type.startsWith('video/') || blob.type === 'text/plain';
  if (viewable) {
    window.open(url, '_blank', 'noopener');
  } else {
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
