import type { Employee } from "./api";

const employeeWorkbookColumns = [
  { header: "사번", key: "employeeNo" },
  { header: "재직", key: "status" },
  { header: "이름", key: "name" },
  { header: "직위", key: "position" },
  { header: "부서", key: "department" },
  { header: "입사일", key: "hireDate" },
  { header: "연봉시기", key: "salaryPeriod" },
  { header: "퇴사일", key: "retirementDate" },
  { header: "주민등록번호", key: "residentRegistrationNumber" },
  { header: "주소", key: "address" },
  { header: "우편번호", key: "zipCode" },
  { header: "휴대폰", key: "mobile" },
  { header: "이메일", key: "email" },
  { header: "학교", key: "school" },
  { header: "학과", key: "major" },
  { header: "졸업일", key: "graduationDate" },
  { header: "기사", key: "engineer" },
  { header: "기사번호", key: "engineerNumber" },
  { header: "기사취득일", key: "engineerDate" },
  { header: "산업기사", key: "industrialEngineer" },
  { header: "산업기사번호", key: "industrialEngineerNumber" },
  { header: "산업기사취득일", key: "industrialEngineerDate" },
  { header: "은행", key: "bank" },
  { header: "계좌번호", key: "accountNumber" },
  { header: "생년월일", key: "birthDate" },
  { header: "과학기술인", key: "scienceTechnician" },
  { header: "과학기술인번호", key: "scienceTechnicianNumber" },
  { header: "과학기술인등록일", key: "scienceTechnicianDate" },
  { header: "학위명", key: "degreeName" },
  { header: "학위번호", key: "degreeNumber" },
  { header: "숨김", key: "hidden" },
] as const;

export type EmployeeWorkbookRow = Record<(typeof employeeWorkbookColumns)[number]["key"], string>;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
const xlsxMimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let crc = i;
    for (let j = 0; j < 8; j += 1) {
      crc = (crc & 1) !== 0 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }
  return table;
})();

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function normalizeText(value: unknown) {
  if (value === undefined || value === null) {
    return "";
  }
  return String(value).replace(/^\uFEFF/, "").trim();
}

function booleanToText(value?: boolean | null) {
  return value ? "Y" : "N";
}

function booleanFromText(value: unknown) {
  const text = normalizeText(value).toLowerCase();
  return ["y", "yes", "true", "1", "o", "on", "예", "재직", "t"].includes(text);
}

function statusLabelFromValue(value?: string | null) {
  switch (normalizeText(value)) {
    case "ACTIVE":
    case "재직":
    case "":
      return "재직";
    case "CONTRACTED":
    case "계약":
      return "계약";
    case "PLANNED":
    case "예정":
      return "예정";
    case "ENDING":
    case "종료예정":
      return "종료예정";
    case "ENDED":
    case "퇴사":
      return "퇴사";
    default:
      return "재직";
  }
}

function statusValueFromText(value: unknown) {
  const text = normalizeText(value);
  switch (text) {
    case "재직":
    case "재직중":
    case "정규직":
    case "ACTIVE":
    case "active":
      return "ACTIVE";
    case "계약":
    case "계약직":
    case "CONTRACTED":
    case "contracted":
      return "CONTRACTED";
    case "예정":
    case "PLANNED":
    case "planned":
      return "PLANNED";
    case "종료예정":
    case "ENDING":
    case "ending":
      return "ENDING";
    case "휴직":
    case "leave":
    case "onleave":
      return "ENDING";
    case "퇴사":
    case "ENDED":
    case "ended":
      return "ENDED";
    default:
      return "ACTIVE";
  }
}

function dateTextFromValue(value?: string | null) {
  const text = normalizeText(value);
  return text ? text.slice(0, 10) : "";
}

function textFromDateSerial(value: unknown) {
  const text = normalizeText(value);
  if (!text) {
    return "";
  }

  const numeric = Number(text);
  if (!Number.isFinite(numeric)) {
    const match = text.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
    if (match) {
      const [, year, month, day] = match;
      return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
    return text.slice(0, 10);
  }

  const excelEpoch = Date.UTC(1899, 11, 30);
  const date = new Date(excelEpoch + numeric * 86400000);
  return Number.isNaN(date.getTime()) ? text : date.toISOString().slice(0, 10);
}

function csvRowsFromText(text: string) {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        currentCell += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && (char === "," || char === "\t")) {
      currentRow.push(currentCell);
      currentCell = "";
      continue;
    }

    if (!inQuotes && (char === "\n" || char === "\r")) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = "";
      continue;
    }

    currentCell += char;
  }

  currentRow.push(currentCell);
  if (currentRow.length > 1 || currentRow[0] !== "") {
    rows.push(currentRow);
  }

  return rows;
}

function readUint16(view: DataView, offset: number) {
  return view.getUint16(offset, true);
}

function readUint32(view: DataView, offset: number) {
  return view.getUint32(offset, true);
}

function writeUint16(target: Uint8Array, offset: number, value: number) {
  const view = new DataView(target.buffer, target.byteOffset, target.byteLength);
  view.setUint16(offset, value, true);
}

function writeUint32(target: Uint8Array, offset: number, value: number) {
  const view = new DataView(target.buffer, target.byteOffset, target.byteLength);
  view.setUint32(offset, value, true);
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function concatBytes(parts: Uint8Array[]) {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function buildZip(entries: Array<{ name: string; data: Uint8Array }>) {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = textEncoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);
    const localHeader = new Uint8Array(30 + nameBytes.length);
    writeUint32(localHeader, 0, 0x04034b50);
    writeUint16(localHeader, 4, 20);
    writeUint16(localHeader, 6, 0);
    writeUint16(localHeader, 8, 0);
    writeUint16(localHeader, 10, 0);
    writeUint16(localHeader, 12, 0);
    writeUint32(localHeader, 14, checksum);
    writeUint32(localHeader, 18, data.length);
    writeUint32(localHeader, 22, data.length);
    writeUint16(localHeader, 26, nameBytes.length);
    writeUint16(localHeader, 28, 0);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    writeUint32(centralHeader, 0, 0x02014b50);
    writeUint16(centralHeader, 4, 20);
    writeUint16(centralHeader, 6, 20);
    writeUint16(centralHeader, 8, 0);
    writeUint16(centralHeader, 10, 0);
    writeUint16(centralHeader, 12, 0);
    writeUint16(centralHeader, 14, 0);
    writeUint32(centralHeader, 16, checksum);
    writeUint32(centralHeader, 20, data.length);
    writeUint32(centralHeader, 24, data.length);
    writeUint16(centralHeader, 28, nameBytes.length);
    writeUint16(centralHeader, 30, 0);
    writeUint16(centralHeader, 32, 0);
    writeUint16(centralHeader, 34, 0);
    writeUint16(centralHeader, 36, 0);
    writeUint32(centralHeader, 38, 0);
    writeUint32(centralHeader, 42, offset);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    offset += localHeader.length + data.length;
  }

  const centralDirectory = concatBytes(centralParts);
  const localData = concatBytes(localParts);
  const eocd = new Uint8Array(22);
  writeUint32(eocd, 0, 0x06054b50);
  writeUint16(eocd, 4, 0);
  writeUint16(eocd, 6, 0);
  writeUint16(eocd, 8, entries.length);
  writeUint16(eocd, 10, entries.length);
  writeUint32(eocd, 12, centralDirectory.length);
  writeUint32(eocd, 16, localData.length);
  writeUint16(eocd, 20, 0);

  return concatBytes([localData, centralDirectory, eocd]);
}

function buildXmlWorkbook(rows: EmployeeWorkbookRow[]) {
  const headerRow = employeeWorkbookColumns.map((column) => column.header);
  const allRows = [headerRow, ...rows.map((row) => employeeWorkbookColumns.map((column) => row[column.key]))];

  const sheetRows = allRows
    .map((row, rowIndex) => {
      const cells = row
        .map((cellValue, cellIndex) => {
          const column = String.fromCharCode(65 + cellIndex);
          const ref = `${column}${rowIndex + 1}`;
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cellValue ?? "")}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRows}</sheetData>
</worksheet>`;
}

function buildWorkbookXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="인사관리" sheetId="1" r:id="rId1" />
  </sheets>
</workbook>`;
}

function buildWorkbookRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml" />
</Relationships>`;
}

function buildRootRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml" />
</Relationships>`;
}

function buildContentTypesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="xml" ContentType="application/xml" />
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml" />
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml" />
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml" />
</Types>`;
}

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="1">
    <font>
      <sz val="11" />
      <color theme="1" />
      <name val="Calibri" />
      <family val="2" />
    </font>
  </fonts>
  <fills count="1">
    <fill>
      <patternFill patternType="none" />
    </fill>
  </fills>
  <borders count="1">
    <border>
      <left />
      <right />
      <top />
      <bottom />
      <diagonal />
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" />
  </cellStyleXfs>
  <cellXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" />
  </cellXfs>
</styleSheet>`;
}

async function inflateDeflatedBytes(bytes: Uint8Array) {
  const streamCtor = (globalThis as typeof globalThis & {
    DecompressionStream?: typeof DecompressionStream;
  }).DecompressionStream;

  if (!streamCtor) {
    throw new Error("이 브라우저는 Excel 압축 해제를 지원하지 않습니다.");
  }

  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const response = new Response(buffer);
  const stream = response.body?.pipeThrough(new streamCtor("deflate-raw"));
  if (!stream) {
    throw new Error("Excel 압축 해제 스트림을 열 수 없습니다.");
  }
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readZipEntries(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const searchStart = Math.max(0, bytes.length - 65557);

  let eocdOffset = -1;
  for (let offset = bytes.length - 22; offset >= searchStart; offset -= 1) {
    if (readUint32(view, offset) === 0x06054b50) {
      eocdOffset = offset;
      break;
    }
  }

  if (eocdOffset < 0) {
    throw new Error("엑셀 파일을 읽을 수 없습니다.");
  }

  const entryCount = readUint16(view, eocdOffset + 10);
  const centralDirectoryOffset = readUint32(view, eocdOffset + 16);
  const entries = new Map<string, string>();
  let cursor = centralDirectoryOffset;

  for (let index = 0; index < entryCount; index += 1) {
    if (readUint32(view, cursor) !== 0x02014b50) {
      throw new Error("엑셀 압축 구조를 해석할 수 없습니다.");
    }

    const compressionMethod = readUint16(view, cursor + 10);
    const compressedSize = readUint32(view, cursor + 20);
    const fileNameLength = readUint16(view, cursor + 28);
    const extraLength = readUint16(view, cursor + 30);
    const commentLength = readUint16(view, cursor + 32);
    const localHeaderOffset = readUint32(view, cursor + 42);
    const fileName = textDecoder.decode(bytes.slice(cursor + 46, cursor + 46 + fileNameLength));

    const localHeaderNameLength = readUint16(view, localHeaderOffset + 26);
    const localHeaderExtraLength = readUint16(view, localHeaderOffset + 28);
    const dataOffset = localHeaderOffset + 30 + localHeaderNameLength + localHeaderExtraLength;
    const compressedBytes = bytes.slice(dataOffset, dataOffset + compressedSize);

    let fileBytes: Uint8Array;
    if (compressionMethod === 0) {
      fileBytes = compressedBytes;
    } else if (compressionMethod === 8) {
      fileBytes = await inflateDeflatedBytes(compressedBytes);
    } else {
      throw new Error("지원하지 않는 Excel 압축 형식입니다.");
    }

    entries.set(fileName, textDecoder.decode(fileBytes));
    cursor += 46 + fileNameLength + extraLength + commentLength;
  }

  return entries;
}

function parseXmlDocument(xml: string) {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  const parserError = document.getElementsByTagName("parsererror")[0];
  if (parserError) {
    throw new Error("엑셀 XML을 읽을 수 없습니다.");
  }
  return document;
}

function parseSharedStrings(sharedStringsXml?: string) {
  if (!sharedStringsXml) {
    return [] as string[];
  }

  const document = parseXmlDocument(sharedStringsXml);
  return Array.from(document.getElementsByTagName("si")).map((node) => {
    const text = Array.from(node.getElementsByTagName("t"))
      .map((child) => child.textContent ?? "")
      .join("");
    return text;
  });
}

function cellValueFromXml(cell: Element, sharedStrings: string[]) {
  const type = cell.getAttribute("t");
  const valueNode = cell.getElementsByTagName("v")[0];
  if (type === "inlineStr") {
    const textNode = cell.getElementsByTagName("t")[0];
    return textNode?.textContent ?? "";
  }
  if (type === "s") {
    const index = Number(valueNode?.textContent ?? "");
    return Number.isFinite(index) ? sharedStrings[index] ?? "" : "";
  }
  if (type === "b") {
    return valueNode?.textContent === "1" ? "Y" : "N";
  }
  return valueNode?.textContent ?? cell.textContent ?? "";
}

function cellReferenceToIndex(reference: string) {
  const letters = reference.replace(/\d+/g, "");
  let result = 0;
  for (let index = 0; index < letters.length; index += 1) {
    result = result * 26 + (letters.charCodeAt(index) - 64);
  }
  return Math.max(0, result - 1);
}

function recordToEmployee(row: Record<string, string>): Partial<Employee> & { employeeNo?: string; name?: string } {
  return {
    employeeNo: normalizeText(row.employeeNo),
    name: normalizeText(row.name),
    status: statusValueFromText(row.status),
    position: normalizeText(row.position) || null,
    department: normalizeText(row.department) || null,
    hireDate: textFromDateSerial(row.hireDate) || null,
    salaryPeriod: normalizeText(row.salaryPeriod) || null,
    retirementDate: textFromDateSerial(row.retirementDate) || null,
    residentRegistrationNumber: normalizeText(row.residentRegistrationNumber) || null,
    address: normalizeText(row.address) || null,
    zipCode: normalizeText(row.zipCode) || null,
    mobile: normalizeText(row.mobile) || null,
    email: normalizeText(row.email) || null,
    school: normalizeText(row.school) || null,
    major: normalizeText(row.major) || null,
    graduationDate: textFromDateSerial(row.graduationDate) || null,
    engineer: booleanFromText(row.engineer),
    engineerNumber: normalizeText(row.engineerNumber) || null,
    engineerDate: textFromDateSerial(row.engineerDate) || null,
    industrialEngineer: booleanFromText(row.industrialEngineer),
    industrialEngineerNumber: normalizeText(row.industrialEngineerNumber) || null,
    industrialEngineerDate: textFromDateSerial(row.industrialEngineerDate) || null,
    bank: normalizeText(row.bank) || null,
    accountNumber: normalizeText(row.accountNumber) || null,
    birthDate: textFromDateSerial(row.birthDate) || null,
    scienceTechnician: booleanFromText(row.scienceTechnician),
    scienceTechnicianNumber: normalizeText(row.scienceTechnicianNumber) || null,
    scienceTechnicianDate: textFromDateSerial(row.scienceTechnicianDate) || null,
    degreeName: normalizeText(row.degreeName) || null,
    degreeNumber: normalizeText(row.degreeNumber) || null,
    hidden: booleanFromText(row.hidden),
  };
}

export function employeeWorkbookRowFromEmployee(employee: Employee): EmployeeWorkbookRow {
  return {
    employeeNo: normalizeText(employee.employeeNo),
    status: statusLabelFromValue(employee.status),
    name: normalizeText(employee.name),
    position: normalizeText(employee.position),
    department: normalizeText(employee.department),
    hireDate: dateTextFromValue(employee.hireDate ?? employee.startDate),
    salaryPeriod: normalizeText(employee.salaryPeriod),
    retirementDate: dateTextFromValue(employee.retirementDate ?? employee.endDate),
    residentRegistrationNumber: normalizeText(employee.residentRegistrationNumber),
    address: normalizeText(employee.address),
    zipCode: normalizeText(employee.zipCode),
    mobile: normalizeText(employee.mobile),
    email: normalizeText(employee.email),
    school: normalizeText(employee.school),
    major: normalizeText(employee.major),
    graduationDate: dateTextFromValue(employee.graduationDate),
    engineer: booleanToText(employee.engineer),
    engineerNumber: normalizeText(employee.engineerNumber),
    engineerDate: dateTextFromValue(employee.engineerDate),
    industrialEngineer: booleanToText(employee.industrialEngineer),
    industrialEngineerNumber: normalizeText(employee.industrialEngineerNumber),
    industrialEngineerDate: dateTextFromValue(employee.industrialEngineerDate),
    bank: normalizeText(employee.bank),
    accountNumber: normalizeText(employee.accountNumber),
    birthDate: dateTextFromValue(employee.birthDate),
    scienceTechnician: booleanToText(employee.scienceTechnician),
    scienceTechnicianNumber: normalizeText(employee.scienceTechnicianNumber),
    scienceTechnicianDate: dateTextFromValue(employee.scienceTechnicianDate),
    degreeName: normalizeText(employee.degreeName),
    degreeNumber: normalizeText(employee.degreeNumber),
    hidden: booleanToText(employee.hidden),
  };
}

export function buildEmployeeWorkbookBlob(employees: Employee[]) {
  const rows = employees.map((employee) => employeeWorkbookRowFromEmployee(employee));
  const files = [
    { name: "[Content_Types].xml", data: textEncoder.encode(buildContentTypesXml()) },
    { name: "_rels/.rels", data: textEncoder.encode(buildRootRelsXml()) },
    { name: "xl/workbook.xml", data: textEncoder.encode(buildWorkbookXml()) },
    { name: "xl/_rels/workbook.xml.rels", data: textEncoder.encode(buildWorkbookRelsXml()) },
    { name: "xl/worksheets/sheet1.xml", data: textEncoder.encode(buildXmlWorkbook(rows)) },
    { name: "xl/styles.xml", data: textEncoder.encode(buildStylesXml()) },
  ];

  return new Blob([buildZip(files)], { type: xlsxMimeType });
}

export async function parseEmployeeWorkbookFile(file: File) {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".csv")) {
    return parseEmployeeCsv(await file.text());
  }
  if (lowerName.endsWith(".xlsx")) {
    return parseEmployeeXlsx(await file.arrayBuffer());
  }
  throw new Error("CSV 또는 XLSX 파일만 업로드할 수 있습니다.");
}

export function employeeWorkbookFileName() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `인사관리_${year}${month}${day}.xlsx`;
}

function parseEmployeeCsv(text: string) {
  const rows = csvRowsFromText(text);
  if (rows.length === 0) {
    return [];
  }

  const headers = rows[0].map((header) => normalizeText(header));
  return rows
    .slice(1)
    .map((row) => {
      const record: Record<string, string> = {};
      headers.forEach((header, index) => {
        const column = employeeWorkbookColumns.find((item) => item.header === header);
        if (!column) {
          return;
        }
        record[column.key] = row[index] ?? "";
      });
      return recordToEmployee(record);
    })
    .filter((row) => Boolean(normalizeText(row.employeeNo) && normalizeText(row.name)));
}

async function parseEmployeeXlsx(buffer: ArrayBuffer) {
  const entries = await readZipEntries(buffer);
  const sheetXml = entries.get("xl/worksheets/sheet1.xml");

  if (!sheetXml) {
    throw new Error("엑셀 시트를 찾을 수 없습니다.");
  }

  const sharedStrings = parseSharedStrings(entries.get("xl/sharedStrings.xml"));
  const document = parseXmlDocument(sheetXml);
  const rows = Array.from(document.getElementsByTagName("row"));

  if (rows.length === 0) {
    return [];
  }

  const headerCells = Array.from(rows[0].getElementsByTagName("c"));
  const headers = new Map<number, string>();
  headerCells.forEach((cell) => {
    const ref = cell.getAttribute("r") ?? "";
    const index = cellReferenceToIndex(ref);
    headers.set(index, normalizeText(cellValueFromXml(cell, sharedStrings)));
  });

  const parsedRows = rows
    .slice(1)
    .map((row) => {
      const cells = Array.from(row.getElementsByTagName("c"));
      const values: string[] = [];
      cells.forEach((cell) => {
        const ref = cell.getAttribute("r") ?? "";
        const index = cellReferenceToIndex(ref);
        values[index] = normalizeText(cellValueFromXml(cell, sharedStrings));
      });

      const record: Record<string, string> = {};
      headers.forEach((header, index) => {
        const column = employeeWorkbookColumns.find((item) => item.header === header);
        if (!column) {
          return;
        }
        record[column.key] = values[index] ?? "";
      });
      return recordToEmployee(record);
    })
    .filter((row) => Boolean(normalizeText(row.employeeNo) && normalizeText(row.name)));

  return parsedRows;
}
