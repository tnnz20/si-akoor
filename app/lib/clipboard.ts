import { toast } from 'sonner';

/**
 * Copies text to the browser clipboard and invokes onSuccess, showing an error toast on failure.
 */
export async function copyToClipboard(text: string, onSuccess?: () => void): Promise<void> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      throw new Error('Clipboard API unavailable');
    }
    await navigator.clipboard.writeText(text);
    onSuccess?.();
  } catch {
    toast.error('Gagal menyalin ke clipboard', {
      description: 'Salin manual teks yang tersedia atau periksa izin clipboard browser.',
    });
  }
}
