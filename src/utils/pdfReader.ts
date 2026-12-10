import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  text: string;
  numPages: number;
  title?: string;
}

interface PositionedTextChunk {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

function groupItemsIntoLines(items: PositionedTextChunk[]): { text: string; y: number; fontSize: number }[] {
  if (items.length === 0) return [];
  // Sort descending Y (top to bottom), then ascending X (left to right)
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3.2) return b.y - a.y;
    return a.x - b.x;
  });

  const lines: { y: number; chunks: PositionedTextChunk[] }[] = [];
  for (const item of sorted) {
    const lastLine = lines[lines.length - 1];
    if (lastLine && Math.abs(lastLine.y - item.y) <= Math.max(3.5, item.fontSize * 0.4)) {
      lastLine.chunks.push(item);
    } else {
      lines.push({ y: item.y, chunks: [item] });
    }
  }

  return lines
    .map((line) => {
      line.chunks.sort((a, b) => a.x - b.x);
      let joined = '';
      let prevEndX = -1;
      let maxFont = 0;

      for (const ch of line.chunks) {
        maxFont = Math.max(maxFont, ch.fontSize);
        if (prevEndX >= 0 && ch.x - prevEndX > Math.max(2.2, ch.fontSize * 0.18) && !joined.endsWith(' ')) {
          joined += ' ';
        }
        joined += ch.str;
        prevEndX = ch.x + ch.width;
      }

      return {
        text: joined.replace(/\s+/g, ' ').trim(),
        y: line.y,
        fontSize: maxFont,
      };
    })
    .filter((l) => l.text.length > 0);
}

function reconstructPageLines(
  chunks: PositionedTextChunk[],
  pageWidth: number,
  pageHeight: number
): string[] {
  if (chunks.length === 0) return [];

  // Filter out tiny isolated page-number footers at very bottom/top edges
  const filtered = chunks.filter((c) => {
    const isEdge = c.y < pageHeight * 0.045 || c.y > pageHeight * 0.965;
    if (isEdge && /^\d{1,4}$/.test(c.str.trim())) return false;
    return true;
  });

  const fontSizes = filtered.map((c) => c.fontSize).sort((a, b) => a - b);
  const medianFont = fontSizes[Math.floor(fontSizes.length * 0.5)] || 10;

  // Detect 2-column D&D adventure layout
  const midX = pageWidth * 0.5;
  const leftItems = filtered.filter((c) => c.x + c.width * 0.5 < midX - 8 && c.width < pageWidth * 0.48);
  const rightItems = filtered.filter((c) => c.x >= midX - 8 && c.width < pageWidth * 0.48);
  const spansCenter = filtered.filter(
    (c) => c.x < midX - 14 && c.x + c.width > midX + 14
  );

  const isTwoColumn =
    leftItems.length >= 12 && rightItems.length >= 12 && pageWidth > 350;

  let orderedLines: { text: string; y: number; fontSize: number }[] = [];

  if (isTwoColumn) {
    // Full-width top banners/headers above main columns
    const highestColY = Math.max(
      leftItems[0] ? Math.max(...leftItems.map((i) => i.y)) : 0,
      rightItems[0] ? Math.max(...rightItems.map((i) => i.y)) : 0
    );
    const headerItems = spansCenter.filter((i) => i.y >= highestColY - 24);
    const bodySpans = spansCenter.filter((i) => i.y < highestColY - 24);

    // Distribute remaining spanning items into left or right based on start X
    const leftPool = [...leftItems];
    const rightPool = [...rightItems];
    for (const sp of bodySpans) {
      if (sp.x < midX * 0.65) leftPool.push(sp);
      else rightPool.push(sp);
    }

    orderedLines = [
      ...groupItemsIntoLines(headerItems),
      ...groupItemsIntoLines(leftPool),
      ...groupItemsIntoLines(rightPool),
    ];
  } else {
    orderedLines = groupItemsIntoLines(filtered);
  }

  return orderedLines.map((line) => {
    const clean = line.text.trim();
    // Promote larger visual PDF headings to markdown headings when not already formatted
    if (
      clean.length >= 3 &&
      clean.length <= 80 &&
      !/^#/.test(clean) &&
      !/^[•\-*]/.test(clean) &&
      !/^\d+$/.test(clean)
    ) {
      if (line.fontSize >= medianFont * 1.45) {
        return `# ${clean}`;
      }
      if (line.fontSize >= medianFont * 1.2) {
        return `## ${clean}`;
      }
    }
    return clean;
  });
}

export async function extractTextFromPdfFile(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<PdfExtractionResult> {
  const isPdf =
    file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  if (!isPdf) {
    throw new Error('Selecione um arquivo válido no formato .pdf.');
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  let docTitle: string | undefined;
  try {
    const meta = await pdf.getMetadata();
    const info = meta.info as Record<string, unknown> | undefined;
    if (info && typeof info.Title === 'string' && info.Title.trim().length > 2) {
      docTitle = info.Title.trim();
    }
  } catch {
    // ignore metadata read errors
  }

  const maxPages = Math.min(pdf.numPages, 220);
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    onProgress?.(pageNum, maxPages);
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();

    const chunks: PositionedTextChunk[] = [];
    for (const rawItem of content.items) {
      if (!('str' in rawItem) || !rawItem.str || !rawItem.str.trim()) continue;
      const tr = rawItem.transform;
      const fontSize = Math.max(6, Math.hypot(tr[0], tr[1]) || Math.abs(tr[3]) || 10);
      chunks.push({
        str: rawItem.str,
        x: tr[4],
        y: tr[5],
        width: rawItem.width ?? rawItem.str.length * fontSize * 0.5,
        fontSize,
      });
    }

    const lines = reconstructPageLines(chunks, viewport.width, viewport.height);
    if (lines.length > 0) {
      pageTexts.push(lines.join('\n'));
    }
  }

  const combined = pageTexts.join('\n\n').trim();
  if (!combined) {
    throw new Error(
      'Este PDF parece conter apenas imagens escaneadas sem camada de texto selecionável.'
    );
  }

  return {
    text: combined,
    numPages: pdf.numPages,
    title: docTitle,
  };
}
