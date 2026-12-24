import { expect, test } from "vitest";
import { xlsxToCsv } from "./xlsxToCsv";

/** A zip with nothing compressed, which is all an .xlsx has to be. */
function zip(parts) {
  const bytes = (s) => new TextEncoder().encode(s);
  const out = [], list = [];
  let at = 0;
  for (const [name, text] of Object.entries(parts)) {
    const n = bytes(name), body = bytes(text);
    const head = new DataView(new ArrayBuffer(30)), entry = new DataView(new ArrayBuffer(46));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(26, n.length, true);
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint32(20, body.length, true);
    entry.setUint16(28, n.length, true);
    entry.setUint32(42, at, true);
    out.push(head, n, body);
    list.push(entry, n);
    at += 30 + n.length + body.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint32(12, list.reduce((sum, x) => sum + x.byteLength, 0), true);
  end.setUint32(16, at, true);
  return new Blob([...out, ...list, end]);
}

const workbook = (rows, more = {}) => zip({
  "xl/workbook.xml": '<workbook><sheets><sheet name="A" sheetId="1" r:id="r1"/></sheets></workbook>',
  "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="r1" Type="x/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  "xl/styles.xml": '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="[h]:mm"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/></cellXfs></styleSheet>',
  "xl/sharedStrings.xml": '<sst><si><t>Item</t></si><si/><si><t>a, b &amp; </t></si><si><r><t>two </t></r><r><t>runs</t></r><rPh><t>x</t></rPh></si></sst>',
  "xl/worksheets/sheet1.xml": `<worksheet><sheetData>${rows}</sheetData></worksheet>`,
  ...more,
});
const csv = async (rows, more) => (await xlsxToCsv(workbook(rows, more))).text();

test("words, numbers, dates and blanks", async () => {
  expect(await csv(`<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>When</t></is></c></row>
    <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" s="1"><v>45659</v></c><c r="C2"><v>5.0</v></c></row>
    <row r="4"><c r="A4" t="s"><v>3</v></c><c r="B4" s="1"><v>45659.5</v></c><c r="C4" t="b"><v>1</v></c></row>
    <row r="5"/><row r="6"><c r="B6" t="e"><v>#N/A</v></c><c r="C6" s="2"><v>1.25</v></c></row>`)).toBe(
    'Item,When\n"a, b & ",2025-01-02,5\n,,\ntwo runs,2025-01-02 12:00:00,True\n,,\n,,"1 day, 6:00:00"\n');
});

test("a workbook of another kind is left to the server", async () => {
  await expect(csv("")).rejects.toThrow();
  await expect(xlsxToCsv(new Blob(["not a workbook"]))).rejects.toThrow();
});
