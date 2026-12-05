import { JSDOM } from 'jsdom';
import { workbook } from './xlsx-fixture.mjs';
import { readWorkbook } from '../health/health-data.mjs';
import assert from 'node:assert/strict';
import {parseInbody,parseCheckup} from '../health/health-data.mjs';
const sheets=[{name:'�������',rows:[['�˻���','ü��(kg)','��ݱٷ�(kg)','ü���淮(kg)','ü�����(%)','InBody ����','BMI'],['2025-01-01',70,32,12,17.14,85,25],['2025-03-04',71,33,12,16.9,86,25.1],['2025-02-03',70.5,32.4,12.1,17.16,85,25.05]]},{name:'������ �м�',rows:[['������ ����(������) ��ȭ'],['����','2025-01-01','2025-02-03','2025-03-04','���� ���(kg)'],['����',3,3.1,3.2,0.1],['������ ü���淮 ��ȭ'],['����','2025-01-01','2025-02-03'],['����',1,0.9]]}];
const body=parseInbody(sheets);
assert.equal(body.rows.length,3);assert.equal(body.rows.at(-1).date,'2025-03-04');assert.equal(body.rows.at(-1).muscle,33);assert.equal(body.rows.at(-1).score,86);assert.equal(body.segments.length,2);assert.equal(body.segments[0].values.at(-1).value,3.2);
const parsed=parseCheckup('# ����\n- ������: 2025-04-01\n## ���\n### �索�� �˻�\n| �˻� �׸� | ��ȸ ��� | ���ع��� | ���� ��� |\n| --- | --- | --- | --- |\n| ����˻�(����)(����) | 91 mg/dL | 70?99 mg/dL | 89 |\n### ��������\n- �˻��� �ȳ�\n# ���� ���\n1. ����');
assert.equal(parsed.date,'2025-04-01');assert.equal(parsed.keyMetrics.length,1);assert.equal(parsed.keyMetrics[0].value,'91 mg/dL');assert.equal(parsed.followups.length,2);
assert.equal(parseInbody([{rows:[['�˻���','ü��(kg)','��ݱٷ�(kg)'],[45658,70,33]]}]).rows[0].date,'2025-01-01');
assert.equal(parseInbody([]).rows.length,0);
console.log('PASS: InBody rows, date sorting, Excel serial dates, segments, checkup sections and comparison entries.');

const prev=globalThis.DOMParser;globalThis.DOMParser=new JSDOM('').window.DOMParser;
try {
 const buf=workbook([['검사일','체중(kg)','골격근량(kg)','체지방률(%)','InBody 점수'],[45658,70,32,18,84],['2025-03-04',71,33,17,86]]);
 const data=parseInbody(await readWorkbook(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)));
 assert.equal(data.rows.length,2);assert.equal(data.rows[0].date,'2025-01-01');assert.equal(data.rows[1].score,86);
 console.log('PASS: synthetic XLSX compressed workbook parsed locally.');
}finally{globalThis.DOMParser=prev;}
