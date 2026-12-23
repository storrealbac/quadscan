// A PDF with one JPEG per page: all a scanned document needs, in about fifty
// lines, so the example carries no PDF library.

export interface PdfPage {
  /** The bytes of a baseline JPEG, as canvas.toBlob('image/jpeg') makes them. */
  jpeg: Uint8Array;
  width: number;
  height: number;
}

/** Every page is as wide as an A4 sheet, in PDF points. */
const PAGE_WIDTH = 595.28;

export function buildPdf(pages: PdfPage[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;

  const write = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  // Objects are numbered from 1, in the order they are written.
  const object = (...parts: Array<string | Uint8Array>) => {
    offsets.push(length);
    write(`${offsets.length} 0 obj\n`);
    for (const part of parts) write(part);
    write('\nendobj\n');
  };

  write('%PDF-1.4\n');
  // 1: the catalog. 2: the page tree. Then three objects per page.
  const kids = pages.map((_, index) => `${3 + index * 3} 0 R`).join(' ');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);

  pages.forEach((page, index) => {
    const first = 3 + index * 3;
    const height = (PAGE_WIDTH * page.height) / page.width;
    const box = `${PAGE_WIDTH.toFixed(2)} ${height.toFixed(2)}`;
    const draw = `q ${PAGE_WIDTH.toFixed(2)} 0 0 ${height.toFixed(2)} 0 0 cm /Im0 Do Q`;
    object(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${box}] ` +
        `/Resources << /XObject << /Im0 ${first + 2} 0 R >> >> /Contents ${first + 1} 0 R >>`,
    );
    object(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
      page.jpeg,
      '\nendstream',
    );
  });

  const xref = length;
  write(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  for (const offset of offsets) write(`${String(offset).padStart(10, '0')} 00000 n \n`);
  write(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}
