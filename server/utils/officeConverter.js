import path from 'node:path';
import mammoth from 'mammoth';
import ExcelJS from 'exceljs';
import AdmZip from 'adm-zip';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeXmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function columnToLetter(colNumber) {
  let num = colNumber;
  let letters = '';
  while (num > 0) {
    const mod = (num - 1) % 26;
    letters = String.fromCharCode(65 + mod) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters || 'A';
}

function formatBytes(bytes = 0) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function cellToText(cell) {
  if (cell.text !== undefined && cell.text !== null && cell.text !== '') {
    return String(cell.text);
  }
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text || '').join('');
    if (v.result !== undefined) return String(v.result);
    if (v.text !== undefined) return String(v.text);
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v);
  }
  return String(v);
}

function getBrowserImageMime(filePath = '') {
  const ext = path.posix.extname(filePath.toLowerCase());
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.bmp') return 'image/bmp';
  return '';
}

async function convertDocxToHtml(plainBuffer) {
  const result = await mammoth.convertToHtml({ buffer: plainBuffer });
  const body = (result?.value || '').trim();
  return `<div class="office-doc">${body || '<p><em>This Word document has no readable text.</em></p>'}</div>`;
}

function renderSheetTable(sheetName, rowsMatrix) {
  const maxCols = Math.max(1, ...rowsMatrix.map((r) => r.length));
  const headerLetters = Array.from({ length: maxCols }, (_, i) => `<th>${columnToLetter(i + 1)}</th>`).join('');
  const bodyRows = rowsMatrix.slice(0, 400).map((cells, rIdx) => {
    const isHeader = rIdx === 0;
    const tds = Array.from({ length: maxCols }, (_, cIdx) => {
      const tag = isHeader ? 'th' : 'td';
      return `<${tag}>${escapeHtml(cells[cIdx] ?? '')}</${tag}>`;
    }).join('');
    return `<tr><td class="office-row-num">${rIdx + 1}</td>${tds}</tr>`;
  }).join('');

  return `
    <div class="office-sheet">
      <div class="office-sheet-title">Sheet: ${escapeHtml(sheetName)} · ${rowsMatrix.length} rows</div>
      <div class="office-table-wrap">
        <table>
          <thead><tr><th class="office-row-num">#</th>${headerLetters}</tr></thead>
          <tbody>${bodyRows || '<tr><td colspan="2"><em>Empty sheet</em></td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `;
}

async function convertXlsxToHtml(plainBuffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(plainBuffer);

  const sheetsHtml = [];
  workbook.eachSheet((worksheet) => {
    const matrix = [];
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const values = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        values[colNumber - 1] = cellToText(cell);
      });
      matrix.push(values);
    });
    sheetsHtml.push(renderSheetTable(worksheet.name, matrix));
  });

  return sheetsHtml.join('') || '<p><em>This Excel workbook has no sheets.</em></p>';
}

function convertCsvToHtml(plainBuffer, fileName) {
  const text = plainBuffer.toString('utf8');
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const matrix = lines.map((line) => {
    const cells = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current);
    return cells;
  });
  return renderSheetTable(fileName || 'CSV Data', matrix);
}

function extractSlideRelsMap(zip, slideEntryName) {
  const baseName = path.posix.basename(slideEntryName);
  const relsEntry = zip.getEntry(`ppt/slides/_rels/${baseName}.rels`);
  const map = new Map();
  if (!relsEntry) return map;

  const relsXml = relsEntry.getData().toString('utf8');
  const relRegex = /<Relationship\b([^>]*)\/?>/gi;
  let match;
  while ((match = relRegex.exec(relsXml)) !== null) {
    const attrs = match[1] || '';
    const id = attrs.match(/\bId="([^"]+)"/i)?.[1];
    const target = attrs.match(/\bTarget="([^"]+)"/i)?.[1];
    if (!id || !target) continue;

    const normalized = target.startsWith('/')
      ? target.slice(1)
      : path.posix.normalize(path.posix.join('ppt/slides', target));
    map.set(id, normalized);
  }
  return map;
}

function extractTablesFromSlideXml(xml) {
  const tablesHtml = [];
  const tblRegex = /<a:tbl\b[^>]*>([\s\S]*?)<\/a:tbl>/gi;
  let tblMatch;
  while ((tblMatch = tblRegex.exec(xml)) !== null) {
    const trRegex = /<a:tr\b[^>]*>([\s\S]*?)<\/a:tr>/gi;
    const rows = [];
    let trMatch;
    while ((trMatch = trRegex.exec(tblMatch[1])) !== null) {
      const tcRegex = /<a:tc\b[^>]*>([\s\S]*?)<\/a:tc>/gi;
      const cells = [];
      let tcMatch;
      while ((tcMatch = tcRegex.exec(trMatch[1])) !== null) {
        const texts = [];
        const tRegex = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/gi;
        let tMatch;
        while ((tMatch = tRegex.exec(tcMatch[1])) !== null) {
          texts.push(decodeXmlEntities(tMatch[1]));
        }
        const tag = rows.length === 0 ? 'th' : 'td';
        cells.push(`<${tag}>${escapeHtml(texts.join(' ').trim())}</${tag}>`);
      }
      if (cells.length > 0) rows.push(`<tr>${cells.join('')}</tr>`);
    }
    if (rows.length > 0) {
      tablesHtml.push(`<div class="office-table-wrap"><table>${rows.join('')}</table></div>`);
    }
  }
  return tablesHtml;
}

function convertPptxToHtml(plainBuffer) {
  const zip = new AdmZip(plainBuffer);
  const slideEntries = zip
    .getEntries()
    .filter((entry) => /^ppt\/slides\/slide\d+\.xml$/i.test(entry.entryName))
    .sort((a, b) => {
      const numA = Number(a.entryName.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const numB = Number(b.entryName.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return numA - numB;
    });

  if (slideEntries.length === 0) {
    return '<p><em>No slides found in this presentation.</em></p>';
  }

  let totalEmbeddedBytes = 0;
  const MAX_EMBEDDED_BYTES = 6 * 1024 * 1024;

  const slidesHtml = slideEntries.map((entry, idx) => {
    const xml = entry.getData().toString('utf8');
    const xmlNoBg = xml.replace(/<p:bg\b[\s\S]*?<\/p:bg>/gi, '');
    const tablesHtml = extractTablesFromSlideXml(xmlNoBg);
    const xmlNoTables = xmlNoBg.replace(/<a:tbl\b[\s\S]*?<\/a:tbl>/gi, '');

    const paragraphs = [];
    const pRegex = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g;
    let pMatch;
    while ((pMatch = pRegex.exec(xmlNoTables)) !== null) {
      const tRegex = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g;
      const runs = [];
      let tMatch;
      while ((tMatch = tRegex.exec(pMatch[1])) !== null) {
        runs.push(decodeXmlEntities(tMatch[1]));
      }
      const line = runs.join('').trim();
      if (line) {
        paragraphs.push(`<p>${escapeHtml(line)}</p>`);
      }
    }

    const relsMap = extractSlideRelsMap(zip, entry.entryName);
    const imagesHtml = [];
    const seenTargets = new Set();
    const blipRegex = /<a:blip\b[^>]*\br:embed="([^"]+)"/gi;
    let bMatch;
    while ((bMatch = blipRegex.exec(xmlNoBg)) !== null) {
      const rId = bMatch[1];
      const targetPath = relsMap.get(rId);
      if (!targetPath || seenTargets.has(targetPath)) continue;
      seenTargets.add(targetPath);

      const mime = getBrowserImageMime(targetPath);
      if (!mime) continue;
      const mediaEntry = zip.getEntry(targetPath);
      if (!mediaEntry) continue;

      const imgBuffer = mediaEntry.getData();
      if (totalEmbeddedBytes + imgBuffer.length > MAX_EMBEDDED_BYTES) continue;
      totalEmbeddedBytes += imgBuffer.length;

      const dataUri = `data:${mime};base64,${imgBuffer.toString('base64')}`;
      imagesHtml.push(`<img src="${dataUri}" alt="Slide ${idx + 1} image" class="office-slide-img" />`);
    }

    const sections = [
      paragraphs.join(''),
      tablesHtml.join(''),
      imagesHtml.length ? `<div class="office-slide-media">${imagesHtml.join('')}</div>` : '',
    ].filter(Boolean);

    return `
      <div class="office-slide">
        <div class="office-slide-head">Slide ${idx + 1} of ${slideEntries.length}</div>
        <div class="office-slide-body">${sections.join('') || '<p><em>(No readable text or image on this slide)</em></p>'}</div>
      </div>
    `;
  });

  return slidesHtml.join('');
}

function convertZipToHtml(plainBuffer) {
  const zip = new AdmZip(plainBuffer);
  const entries = zip
    .getEntries()
    .sort((a, b) => a.entryName.localeCompare(b.entryName));

  const rows = entries.slice(0, 300).map((entry) => `
    <tr>
      <td>${escapeHtml(entry.entryName)}</td>
      <td style="text-align:right;">${entry.isDirectory ? '—' : escapeHtml(formatBytes(entry.header.size))}</td>
      <td style="text-align:right;">${entry.isDirectory ? '—' : escapeHtml(formatBytes(entry.header.compressedSize))}</td>
    </tr>
  `).join('');

  return `
    <div class="office-sheet">
      <div class="office-sheet-title">Archive Contents · ${entries.filter((e) => !e.isDirectory).length} files</div>
      <div class="office-table-wrap">
        <table>
          <thead><tr><th>Path</th><th style="text-align:right;">Size</th><th style="text-align:right;">Compressed</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="3"><em>Empty archive</em></td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `;
}

export async function buildOfficePreviewHtml(fileName, plainBuffer) {
  const ext = path.extname(String(fileName || '')).toLowerCase();

  try {
    if (ext === '.docx') {
      return await convertDocxToHtml(plainBuffer);
    }
    if (ext === '.xlsx' || ext === '.xlsm') {
      return await convertXlsxToHtml(plainBuffer);
    }
    if (ext === '.csv') {
      return convertCsvToHtml(plainBuffer, fileName);
    }
    if (ext === '.pptx' || ext === '.ppsx') {
      return convertPptxToHtml(plainBuffer);
    }
    if (ext === '.zip') {
      return convertZipToHtml(plainBuffer);
    }
  } catch {
    return null;
  }

  return null;
}

export function inferPreviewMimeType(fileName = '', fallback = '') {
  const ext = path.extname(String(fileName || '')).toLowerCase();
  const map = {
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.bmp': 'image/bmp',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.txt': 'text/plain',
    '.md': 'text/markdown',
    '.json': 'application/json',
    '.csv': 'text/csv',
    '.log': 'text/plain',
    '.xml': 'application/xml',
    '.html': 'text/plain',
    '.css': 'text/plain',
    '.js': 'text/plain',
    '.jsx': 'text/plain',
    '.ts': 'text/plain',
    '.tsx': 'text/plain',
    '.sol': 'text/plain',
    '.py': 'text/plain',
  };
  return map[ext] || (fallback && fallback !== 'application/octet-stream' ? fallback : 'application/octet-stream');
}