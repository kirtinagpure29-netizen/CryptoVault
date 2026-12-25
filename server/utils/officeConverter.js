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

async function convertXlsxToHtml(plainBuffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(plainBuffer);

  const sheetsHtml = [];
  workbook.eachSheet((worksheet) => {
    const rowsHtml = [];
    worksheet.eachRow({ includeEmpty: false }, (row, rowIndex) => {
      const cellsHtml = [];
      row.eachCell({ includeEmpty: true }, (cell) => {
        const tag = rowIndex === 1 ? 'th' : 'td';
        cellsHtml.push(`<${tag}>${escapeHtml(cellToText(cell))}</${tag}>`);
      });
      if (cellsHtml.length > 0) {
        rowsHtml.push(`<tr>${cellsHtml.join('')}</tr>`);
      }
    });

    sheetsHtml.push(`
      <div class="office-sheet">
        <div class="office-sheet-title">Sheet: ${escapeHtml(worksheet.name)}</div>
        <div class="office-table-wrap">
          <table>${rowsHtml.join('') || '<tr><td><em>Empty sheet</em></td></tr>'}</table>
        </div>
      </div>
    `);
  });

  return sheetsHtml.join('') || '<p><em>This Excel workbook has no sheets.</em></p>';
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

    // Ignore explicit slide background (<p:bg>) while keeping all slide pictures & shape images
    const xmlNoBg = xml.replace(/<p:bg\b[\s\S]*?<\/p:bg>/gi, '');

    // 1. Extract text paragraphs
    const paragraphs = [];
    const pRegex = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g;
    let pMatch;
    while ((pMatch = pRegex.exec(xmlNoBg)) !== null) {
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

    // 2. Extract embedded images (<a:blip r:embed="...">) from xmlNoBg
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
      imagesHtml.push(
        `<img src="${dataUri}" alt="Slide ${idx + 1} image" style="max-width:100%;max-height:280px;object-fit:contain;border-radius:8px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.03);" />`
      );
    }

    let bodyHtml = '';
    if (paragraphs.length > 0 && imagesHtml.length > 0) {
      bodyHtml = `
        <div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;">
          <div style="flex:1 1 260px;min-width:220px;">${paragraphs.join('')}</div>
          <div style="flex:1 1 260px;display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-start;">${imagesHtml.join('')}</div>
        </div>
      `;
    } else if (paragraphs.length > 0) {
      bodyHtml = paragraphs.join('');
    } else if (imagesHtml.length > 0) {
      bodyHtml = `<div style="display:flex;flex-wrap:wrap;gap:10px;">${imagesHtml.join('')}</div>`;
    } else {
      bodyHtml = '<p><em>(No readable text or image on this slide)</em></p>';
    }

    return `
      <div class="office-slide">
        <div class="office-slide-head">Slide ${idx + 1}</div>
        <div class="office-slide-body">${bodyHtml}</div>
      </div>
    `;
  });

  return slidesHtml.join('');
}

export async function buildOfficePreviewHtml(fileName, plainBuffer) {
  const ext = path.extname(String(fileName || '')).toLowerCase();

  try {
    if (ext === '.docx') {
      return await convertDocxToHtml(plainBuffer);
    }
    if (ext === '.xlsx') {
      return await convertXlsxToHtml(plainBuffer);
    }
    if (ext === '.pptx') {
      return convertPptxToHtml(plainBuffer);
    }
  } catch {
    return null;
  }

  return null;
}