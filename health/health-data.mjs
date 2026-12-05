// Browser-only parsers. Neither files nor parsed values are uploaded or persisted.
const decoder = new TextDecoder();
const MAX_FILE = 16 * 1024 * 1024;
const MAX_ENTRY = 12 * 1024 * 1024;
const xml = text => {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw Error('���� XML�� ���� �� �����ϴ�.');
  return doc;
};
const tags = (el, name) => Array.from(el.getElementsByTagNameNS('*', name));
const textNodes = el => tags(el, 't').map(t => t.textContent).join('');

async function unzip(buffer) {
  if (buffer.byteLength > MAX_FILE) throw Error('������ �ʹ� Ů�ϴ� (16 MB ����).');
  const view = new DataView(buffer), bytes = new Uint8Array(buffer), entries = new Map();
  let end = view.byteLength - 22;
  while (end >= Math.max(0, view.byteLength - 65557) && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < Math.max(0, view.byteLength - 65557)) throw Error('��ȿ�� XLSX ������ �ƴմϴ�.');
  const count = view.getUint16(end + 10, true);
  let pos = view.getUint32(end + 16, true), total = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > view.byteLength || view.getUint32(pos, true) !== 0x02014b50) throw Error('���� ���� ������ ���� �� �����ϴ�.');
    const method = view.getUint16(pos + 10, true), size = view.getUint32(pos + 20, true), unc = view.getUint32(pos + 24, true);
    const nl = view.getUint16(pos + 28, true), extra = view.getUint16(pos + 30, true), comment = view.getUint16(pos + 32, true), off = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nl));
    pos += 46 + nl + extra + comment;
    if (!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet[^/]*\.xml)$/.test(name)) continue;
    total += unc;
    if (unc > MAX_ENTRY || total > 32 * 1024 * 1024 || off + 30 > view.byteLength || view.getUint32(off, true) !== 0x04034b50) throw Error('���� ���� ���� ũ�� �Ǵ� ������ ���� ������ ������ϴ�.');
    const start = off + 30 + view.getUint16(off + 26, true) + view.getUint16(off + 28, true);
    if (start + size > view.byteLength) throw Error('���� ���� ������ �ջ�Ǿ����ϴ�.');
    const payload = bytes.subarray(start, start + size);
    if (method === 0) entries.set(name, decoder.decode(payload));
    else if (method === 8) {
      const reader = new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      let n = 0, chunks = [];
      try { while (true) { const {done,value} = await reader.read(); if (done) break; n += value.length; if (n > unc || n > MAX_ENTRY) throw Error('���� ���� ũ�� ���� �ʰ�'); chunks.push(value); } }
      finally { await reader.cancel().catch(()=>{}); }
      if (n !== unc) throw Error('���� ���� ���� ���� ����ġ');
      entries.set(name, await new Blob(chunks).text());
    } else throw Error('�������� �ʴ� ���� ���� �����Դϴ�.');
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
  if (!zip.has('xl/workbook.xml') || !zip.has('xl/_rels/workbook.xml.rels')) throw Error('���� ��Ʈ ����� ã�� �� �����ϴ�.');
  const strings = zip.has('xl/sharedStrings.xml') ? tags(xml(zip.get('xl/sharedStrings.xml')), 'si').map(textNodes) : [];
  const rels = new Map(tags(xml(zip.get('xl/_rels/workbook.xml.rels')), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const wb = xml(zip.get('xl/workbook.xml'));
  const date1904 = ['1','true'].includes(tags(wb,'workbookPr')[0]?.getAttribute('date1904'));
  return tags(wb,'sheet').map(sheet => {
    const target = rels.get(sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id') || sheet.getAttribute('r:id')) || '';
    const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//,'');
    const raw = zip.get(path);
    if (!raw) return {name:sheet.getAttribute('name'), rows:[], date1904};
    const rows = tags(xml(raw),'row').slice(0,10000).map(row => {
      const cells = [];
      for (const c of tags(row,'c')) {
        const col = colIndex(c.getAttribute('r') || 'A1');
        if (col > 255) continue;
        const type=c.getAttribute('t'), value=tags(c,'v')[0]?.textContent;
        cells[col] = type==='s' ? strings[Number(value)] || '' : type==='inlineStr' ? textNodes(c) : type==='str'||type==='d' ? value||'' : type==='e' ? '' : value===undefined||value==='' ? '' : Number.isFinite(Number(value)) ? Number(value) : value;
      }
      return cells;
    });
    return {name:sheet.getAttribute('name'),rows,date1904};
  });
}

const normalized = value => String(value ?? '').toLowerCase().replace(/\s+/g,'').replace(/[()����]/g,'');
const num = value => value === null || value === undefined || String(value).trim()==='' ? null : Number.isFinite(Number(value)) ? Number(value) : null;
function date(value, date1904=false) {
  if (typeof value === 'number' && value > 0 && value < 150000) return new Date((value-(date1904?24107:25569))*86400000).toISOString().slice(0,10);
  const m = String(value??'').match(/(\d{4})[-./��]\s*(\d{1,2})[-./��]\s*(\d{1,2})/);
  if (!m) return null;
  const d = `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  return Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d ? d : null;
}
export const metrics = [
  ['weight','ü��','kg','ü��kg'], ['muscle','��ݱٷ�','kg','��ݱٷ�kg'], ['fat','ü���淮','kg','ü���淮kg'], ['fatPct','ü�����','%','ü�����%'],
  ['score','InBody ����','��','inbody����'], ['bmi','BMI','kg/��','bmi'], ['bmr','���ʴ�緮','kcal','���ʴ�緮kcal'], ['waistHip','���������','','���������'], ['visceral','�������淹��','����','�������淹��'],
  ['water','ü����','L','ü����l'], ['protein','�ܹ���','kg','�ܹ���kg'], ['mineral','������','kg','������kg'], ['leanMuscle','������','kg','������kg'], ['lean','�����淮','kg','�����淮kg']
];
export function parseInbody(sheets) {
  let rows=[], segments=[];
  for (const sheet of sheets) {
    const headerIndex=sheet.rows.findIndex(r=>r.some(v=>normalized(v)==='�˻���')&&r.some(v=>normalized(v)==='��ݱٷ�kg')&&r.some(v=>normalized(v)==='ü��kg'));
    if (headerIndex>=0) {
      const header=sheet.rows[headerIndex].map(normalized), d=header.indexOf('�˻���');
      const candidate=sheet.rows.slice(headerIndex+1).map(r=>({date:date(r[d],sheet.date1904), ...Object.fromEntries(metrics.map(([key,,,label])=>[key,num(r[header.indexOf(label)])]))})).filter(r=>r.date&&r.weight!==null&&r.muscle!==null);
      if(candidate.length>rows.length) rows=candidate;
    }
    let kind='', columns=[];
    for (const row of sheet.rows) {
      if(row.some(v=>typeof v==='string'&&v.includes('������')&&v.includes('����'))) {kind='muscle';columns=[];continue;}
      if(row.some(v=>typeof v==='string'&&v.includes('������')&&v.includes('ü����'))) {kind='fat';columns=[];continue;}
      if(!kind) continue;
      const region=row.findIndex(v=>normalized(v)==='����');
      if(region>=0){columns=row.map((v,i)=>({i,date:date(v,sheet.date1904)})).filter(x=>x?.date).sort((a,b)=>a.date.localeCompare(b.date));continue;}
      const part=row.find(v=>['����','������','����','�޴ٸ�','�����ٸ�'].includes(normalized(v)));
      if(part&&columns.length) segments.push({kind,part,values:columns.map(c=>({date:c.date,value:num(row[c.i])})).filter(x=>x.value!==null)});
    }
  }
  const byDate=new Map(rows.map(r=>[r.date,r]));
  return {rows:[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)),segments};
}

const clean = x => String(x??'').trim().replace(/\*\*/g,'');
export function parseCheckup(markdown) {
  const source=String(markdown).slice(0,2000000), sections=[];
  let section={title:'���� ����',lines:[],tables:[]}; sections.push(section);
  let table=null;
  for (const line of source.split(/\r?\n/)) {
    const heading=line.match(/^#{1,3}\s+(.+)/);
    if (heading) {section={title:clean(heading[1]),lines:[],tables:[]};sections.push(section);table=null;continue;}
    if (/^\s*\|/.test(line)) {
      const cells=line.trim().replace(/^\||\|$/g,'').split('|').map(clean);
      if(cells.every(c=>/^[:\-\s]+$/.test(c))) continue;
      if(!table){table={header:cells,rows:[]};section.tables.push(table);}else if(cells.length===table.header.length)table.rows.push(cells);
      continue;
    }
    table=null;
    if(line.trim()&&line.trim()!=='---')section.lines.push(clean(line.replace(/^\s*[-*]\s+/,'')));
  }
  const found=source.match(/������\s*:\s*(\d{4}[-./��]\s*\d{1,2}[-./��]\s*\d{1,2})/);
  const examinationDate=found?date(found[1]):null;
  const entries=sections.flatMap(s=>s.tables.flatMap(t=>t.header[0]?.includes('�׸�')?t.rows.map(r=>({category:s.title,label:r[0],value:r[1],reference:r.length>=4?r[2]:'',previous:r.length>=4?r[3]:r[2]||''})):[]));
  const preferred=[['��������',/����˻�.*����|^��������$/],['HbA1c',/HbA1c-NGSP/i],['���ݷ����׷�',/^���ݷ����׷�$/],['LDL',/^LDL �ݷ����׷�/],['HDL',/^HDL �ݷ����׷�/],['�߼�����',/^�߼�����$/],['����',/^����\(�����/],['�㸮�ѷ�',/^�㸮�ѷ�$/],['AST',/^AST\(/],['ALT',/^ALT\(/],['ũ����Ƽ��',/^ũ����Ƽ��$/],['e-GFR',/�Ż籸ü������/],['���',/^���$/]];
  const keyMetrics=preferred.flatMap(([name,re])=>{const matches=entries.filter(x=>re.test(x.label));const e=matches.find(x=>x.reference&&/\d/.test(x.reference))||matches[0];return e?[{...e,name}]:[];});
  const followups=sections.filter(s=>/^(��������|�������, ��Ÿ|���� ���|���� �ǵ� �޸�)$/.test(s.title));
  return {date:examinationDate,sections:sections.filter(s=>s.lines.length||s.tables.length),keyMetrics,followups};
}
