// Browser-only parsers. Neither files nor parsed values are uploaded or persisted.
const decoder = new TextDecoder();
const MAX_FILE = 16 * 1024 * 1024;
const MAX_ENTRY = 12 * 1024 * 1024;
const xml = text => {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw Error('엑셀 XML을 읽을 수 없습니다.');
  return doc;
};
const tags = (el, name) => Array.from(el.getElementsByTagNameNS('*', name));
const textNodes = el => tags(el, 't').filter(t => {
  for (let p = t.parentNode; p && p !== el; p = p.parentNode) if (p.localName === 'rPh') return false;
  return true;
}).map(t => t.textContent).join('');

async function unzip(buffer) {
  if (buffer.byteLength > MAX_FILE) throw Error('파일이 너무 큽니다 (16 MB 이하).');
  const view = new DataView(buffer), bytes = new Uint8Array(buffer), entries = new Map();
  let end = view.byteLength - 22;
  while (end >= Math.max(0, view.byteLength - 65557) && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < Math.max(0, view.byteLength - 65557)) throw Error('유효한 XLSX 파일이 아닙니다.');
  const count = view.getUint16(end + 10, true);
  let pos = view.getUint32(end + 16, true), total = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > view.byteLength || view.getUint32(pos, true) !== 0x02014b50) throw Error('엑셀 압축 구조를 읽을 수 없습니다.');
    const method = view.getUint16(pos + 10, true), size = view.getUint32(pos + 20, true), unc = view.getUint32(pos + 24, true);
    const nl = view.getUint16(pos + 28, true), extra = view.getUint16(pos + 30, true), comment = view.getUint16(pos + 32, true), off = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nl));
    const key = name.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
    pos += 46 + nl + extra + comment;
    if (!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedstrings\.xml|worksheets\/[^/]+\.xml)$/.test(key)) continue;
    total += unc;
    if (unc > MAX_ENTRY || total > 32 * 1024 * 1024 || off + 30 > view.byteLength || view.getUint32(off, true) !== 0x04034b50) throw Error('엑셀 압축 파일 크기 또는 구조가 지원 범위를 벗어났습니다.');
    const start = off + 30 + view.getUint16(off + 26, true) + view.getUint16(off + 28, true);
    if (start + size > view.byteLength) throw Error('엑셀 압축 파일이 손상되었습니다.');
    const payload = bytes.subarray(start, start + size);
    if (method === 0) entries.set(key, decoder.decode(payload));
    else if (method === 8) {
      const reader = new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      let n = 0, chunks = [];
      try { while (true) { const {done,value} = await reader.read(); if (done) break; n += value.length; if (n > unc || n > MAX_ENTRY) throw Error('압축 해제 크기 제한 초과'); chunks.push(value); } }
      finally { await reader.cancel().catch(()=>{}); }
      if (n !== unc) throw Error('엑셀 압축 해제 길이 불일치');
      entries.set(key, await new Blob(chunks).text());
    } else throw Error('지원하지 않는 엑셀 압축 형식입니다.');
  }
  return entries;
}

function colIndex(ref) {
  let n = 0;
  for (const c of (ref.match(/^[A-Z]+/) || ['A'])[0]) n = n * 26 + c.charCodeAt(0) - 64;
  return n - 1;
}
export async function readWorkbook(buffer) {
  const zip = await unzip(buffer);
  if (!zip.has('xl/workbook.xml') || !zip.has('xl/_rels/workbook.xml.rels')) throw Error('엑셀 시트 목록을 찾을 수 없습니다.');
  const strings = zip.has('xl/sharedstrings.xml') ? tags(xml(zip.get('xl/sharedstrings.xml')), 'si').map(textNodes) : [];
  const rels = new Map(tags(xml(zip.get('xl/_rels/workbook.xml.rels')), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const wb = xml(zip.get('xl/workbook.xml'));
  const date1904 = ['1','true'].includes(tags(wb,'workbookPr')[0]?.getAttribute('date1904'));
  return tags(wb,'sheet').map(sheet => {
    const rid = sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id') || sheet.getAttributeNS('http://purl.oclc.org/ooxml/officeDocument/relationships','id') || sheet.getAttribute('r:id');
    const target = rels.get(rid) || '';
    const cleanTarget = target.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^\.\//, '');
    const path = (cleanTarget.toLowerCase().startsWith('xl/') ? cleanTarget : 'xl/' + cleanTarget).toLowerCase();
    const raw = zip.get(path);
    if (!raw) return {name:sheet.getAttribute('name'), rows:[], date1904};
    const rows = tags(xml(raw),'row').slice(0,10000).map(row => {
      const cells = [];
      let nextCol = 0;
      for (const c of tags(row,'c')) {
        const ref = c.getAttribute('r');
        const col = ref ? colIndex(ref) : nextCol;
        nextCol = col + 1;
        if (col > 255) continue;
        const type=c.getAttribute('t'), value=tags(c,'v')[0]?.textContent;
        cells[col] = type==='s' ? strings[Number(value)] || '' : type==='inlineStr' ? textNodes(c) : type==='str'||type==='d' ? value||'' : type==='e' ? '' : value===undefined||value==='' ? '' : Number.isFinite(Number(value)) ? Number(value) : value;
      }
      return cells;
    });
    return {name:sheet.getAttribute('name'),rows,date1904};
  });
}

const normalized = value => String(value ?? '').normalize('NFC').toLowerCase().replace(/\s+/g,'').replace(/[()（）]/g,'');
const num = value => value === null || value === undefined || String(value).trim()==='' ? null : Number.isFinite(Number(value)) ? Number(value) : null;
function date(value, date1904=false) {
  if (typeof value === 'number' && value > 0 && value < 150000) return new Date(Math.round((value-(date1904?24107:25569))*86400)*1000).toISOString().slice(0,10);
  const m = String(value??'').match(/(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})/);
  if (!m) return null;
  const d = `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  return Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d ? d : null;
}
export const metrics = [
  ['weight','체중','kg','체중kg'], ['muscle','골격근량','kg','골격근량kg'], ['fat','체지방량','kg','체지방량kg'], ['fatPct','체지방률','%','체지방률%'],
  ['score','InBody 점수','점','inbody점수'], ['bmi','BMI','kg/㎡','bmi'], ['bmr','기초대사량','kcal','기초대사량kcal'], ['waistHip','복부지방률','','복부지방률'], ['visceral','내장지방레벨','레벨','내장지방레벨'],
  ['water','체수분','L','체수분l'], ['protein','단백질','kg','단백질kg'], ['mineral','무기질','kg','무기질kg'], ['leanMuscle','근육량','kg','근육량kg'], ['lean','제지방량','kg','제지방량kg'],
  ['targetWeight','적정체중','kg','적정체중kg'], ['weightControl','체중조절','kg','체중조절kg'], ['fatControl','지방조절','kg','지방조절kg'], ['muscleControl','근육조절','kg','근육조절kg']
];
const metricScore = list => list.reduce((sum, r) => sum + metrics.reduce((n, [k]) => n + (r[k] !== null ? 1 : 0), 0), 0);
function safeDriveUrl(value) {
  try {
    const u = new URL(String(value ?? '').trim());
    return u.protocol === 'https:' && (u.hostname === 'drive.google.com' || u.hostname === 'docs.google.com') ? u.href : '';
  } catch { return ''; }
}
function formatTime(value) {
  if (typeof value === 'number' && value >= 0 && value < 1) {
    const total = Math.max(0, Math.min(1439, Math.round(value * 1440)));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  const m = String(value ?? '').match(/\b(\d{1,2}:\d{2})\b/);
  return m ? m[1] : '';
}
export function parseInbody(sheets) {
  let rows=[], segments=[], sources=[];
  for (const sheet of sheets) {
    const headerIndex=sheet.rows.findIndex(r=>r.some(v=>normalized(v)==='검사일')&&r.some(v=>normalized(v)==='골격근량kg')&&r.some(v=>normalized(v)==='체중kg'));
    if (headerIndex>=0) {
      const header=sheet.rows[headerIndex].map(normalized), d=header.indexOf('검사일');
      const candidate=sheet.rows.slice(headerIndex+1).map(r=>({date:date(r[d],sheet.date1904), ...Object.fromEntries(metrics.map(([key,,,label])=>[key,num(r[header.indexOf(label)])]))})).filter(r=>r.date&&r.weight!==null&&r.muscle!==null);
      if(candidate.length>rows.length||(candidate.length===rows.length&&metricScore(candidate)>metricScore(rows))) rows=candidate;
    }
    const srcHeaderIndex=sheet.rows.findIndex(r=>{
      const h=r.map(normalized);
      return !(h.includes('체중kg')&&h.includes('골격근량kg'))
        && (h.includes('inbody검사일')||h.includes('검사일'))
        && (h.includes('googledrive원본')||h.includes('원본파일')||h.includes('비고'));
    });
    if (srcHeaderIndex>=0) {
      const h=sheet.rows[srcHeaderIndex].map(normalized);
      const dCol=h.includes('inbody검사일')?h.indexOf('inbody검사일'):h.indexOf('검사일');
      const fileCol=h.indexOf('원본파일'), timeCol=h.indexOf('검사시간'), urlCol=h.indexOf('googledrive원본'), noteCol=h.indexOf('비고');
      for (const r of sheet.rows.slice(srcHeaderIndex+1)) {
        const d=date(r[dCol],sheet.date1904);
        if (!d) continue;
        sources.push({
          date:d,
          fileName:fileCol>=0?String(r[fileCol]??'').trim():'',
          time:timeCol>=0?formatTime(r[timeCol]):'',
          url:urlCol>=0?safeDriveUrl(r[urlCol]):'',
          note:noteCol>=0?String(r[noteCol]??'').trim():''
        });
      }
    }
    let kind='', columns=[];
    for (const row of sheet.rows) {
      if(row.some(v=>typeof v==='string'&&v.includes('부위별')&&v.includes('근육'))) {kind='muscle';columns=[];continue;}
      if(row.some(v=>typeof v==='string'&&v.includes('부위별')&&v.includes('체지방'))) {kind='fat';columns=[];continue;}
      if(!kind) continue;
      const region=row.findIndex(v=>normalized(v)==='부위');
      if(region>=0){columns=row.map((v,i)=>({i,date:date(v,sheet.date1904)})).filter(x=>x?.date).sort((a,b)=>a.date.localeCompare(b.date));continue;}
      const part=row.find(v=>['왼팔','오른팔','몸통','왼다리','오른다리'].includes(normalized(v)));
      if(part&&columns.length) segments.push({kind,part,values:columns.map(c=>({date:c.date,value:num(row[c.i])})).filter(x=>x.value!==null)});
    }
  }
  const sourceByDate=new Map(sources.map(s=>[s.date,s]));
  const byDate=new Map(rows.map(r=>[r.date,sourceByDate.has(r.date)?{...r,source:sourceByDate.get(r.date)}:r]));
  return {rows:[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)),segments,sources:[...sourceByDate.values()].sort((a,b)=>a.date.localeCompare(b.date))};
}

const clean = x => String(x??'').trim().replace(/\*\*/g,'');
const UNIT_RE = /(mg\/dL|g\/dL|IU\/L|U\/L|mmHg|cm|%|mL\/min\/1\.73[㎡m²2]?)/i;
const BARE_NUM = /^-?\d+(?:\.\d+)?$/;
export function parseCheckup(markdown) {
  const source=String(markdown).slice(0,2000000), sections=[];
  let currentH2='';
  let section={title:'검진 개요',group:'',lines:[],tables:[]}; sections.push(section);
  let table=null;
  for (const line of source.split(/\r?\n/)) {
    const heading=line.match(/^(#{1,3})\s+(.+)/);
    if (heading) {
      const level=heading[1].length, title=clean(heading[2]);
      if(level===1) currentH2='';
      else if(level===2) currentH2=title;
      section={title,group:level===3?currentH2:'',lines:[],tables:[]};
      sections.push(section);table=null;continue;
    }
    if (/^\s*\|/.test(line)) {
      const cells=line.trim().replace(/^\||\|$/g,'').split('|').map(clean);
      if(cells.every(c=>/^[:\-\s]+$/.test(c))) continue;
      if(!table){table={header:cells,rows:[]};section.tables.push(table);}else if(cells.length===table.header.length)table.rows.push(cells);
      continue;
    }
    table=null;
    if(line.trim()&&line.trim()!=='---')section.lines.push(clean(line.replace(/^\s*[-*]\s+/,'')));
  }
  const found=source.match(/검진일\s*:\s*(\d{4}[-./년]\s*\d{1,2}[-./월]\s*\d{1,2})/);
  const examinationDate=found?date(found[1]):null;
  const entries=sections.flatMap(s=>s.tables.flatMap(t=>t.header[0]?.includes('항목')?t.rows.map(r=>({category:s.title,label:r[0],value:r[1],reference:r.length>=4?r[2]:'',previous:r.length>=4?r[3]:r[2]||''})):[]));
  const preferred=[['공복혈당',/혈당검사.*식전|^공복혈당$/],['HbA1c',/HbA1c-NGSP/i],['총콜레스테롤',/^총콜레스테롤$/],['LDL',/^LDL 콜레스테롤/],['HDL',/^HDL 콜레스테롤/],['중성지방',/^중성지방$/],['혈압',/^혈압\(수축기/],['허리둘레',/^허리둘레$/],['AST',/^AST\(/],['ALT',/^ALT\(/],['γ-GTP',/γ-GTP|감마지티피/i],['혈색소',/^혈색소$/],['크레아티닌',/^크레아티닌$/],['e-GFR',/신사구체여과율/],['요산',/^요산$/],['hs-CRP',/hs-CRP|고감도 C-반응성단백/i]];
  const keyMetrics=preferred.flatMap(([name,re])=>{
    const matches=entries.filter(x=>re.test(x.label));
    const e=matches.find(x=>x.reference&&/\d/.test(x.reference))||matches[0];
    if(!e) return [];
    const valUnit=e.value.match(UNIT_RE)?.[0]||'', refUnit=e.reference.match(UNIT_RE)?.[0]||'', unit=valUnit||refUnit;
    const value=BARE_NUM.test(e.value.trim())&&refUnit?`${e.value.trim()} ${refUnit}`:e.value;
    const previous=BARE_NUM.test((e.previous||'').trim())&&unit?`${e.previous.trim()} ${unit}`:e.previous;
    return [{...e,name,value,previous}];
  });
  const followups=sections.filter(s=>/^(추적검진|정기검진, 기타|검토 요약|전사 판독 메모)$/.test(s.title));
  return {date:examinationDate,sections:sections.filter(s=>s.lines.length||s.tables.length),keyMetrics,followups};
}
