export async function renderMonitoringPdf(blob, signal) {
  const [{ getDocument, GlobalWorkerOptions }, buffer] = await Promise.all([
    import('pdfjs-dist/build/pdf.mjs'),
    blob.arrayBuffer(),
  ]);
  if (signal.aborted) return [];

  GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const loadingTask = getDocument({ data: new Uint8Array(buffer) });
  const cancel = () => { loadingTask.destroy().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const pdf = await loadingTask.promise;
    const pages = [];
    for (let number = 1; number <= pdf.numPages && !signal.aborted; number++) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      pages.push(canvas.toDataURL('image/png'));
      canvas.width = 0;
      canvas.height = 0;
    }
    return pages;
  } finally {
    signal.removeEventListener('abort', cancel);
    if (!signal.aborted) await loadingTask.destroy();
  }
}
