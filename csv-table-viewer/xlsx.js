"use strict";

const TableXlsx = (() => {
  const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const spreadsheetNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const documentRel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const packageRel = "http://schemas.openxmlformats.org/package/2006/relationships";
  const contentNs = "http://schemas.openxmlformats.org/package/2006/content-types";
  const xlsxType = "application/vnd.openxmlformats-officedocument.spreadsheetml";

  function columnName(index) {
    let name = "";
    for (let number = index + 1; number > 0; number = Math.floor((number - 1) / 26)) {
      name = String.fromCharCode(65 + (number - 1) % 26) + name;
    }
    return name;
  }

  function xmlText(value) {
    // Excel reserves _xHHHH_ for escaped characters, including XML-invalid controls.
    return value.replace(/_x[0-9a-f]{4}_|[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/gi, (match) =>
      match.length > 1 ? "_x005F_" + match.slice(1) : "_x" + match.charCodeAt(0).toString(16).padStart(4, "0") + "_")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  async function create(table) {
    const rows = TableFormats.allRows(table);
    if (rows.length > 1048576 || table.columns > 16384) {
      throw new Error("Excel supports up to 1,048,576 rows and 16,384 columns per sheet.");
    }
    const columns = Array.from({ length: table.columns }, (_, index) => columnName(index));
    const cells = rows.map((row, index) => {
      const number = index + 1;
      const entries = row.map((value, column) => {
        if (value.length > 32767) {
          throw new Error("Cell " + columns[column] + number + " exceeds Excel’s 32,767-character limit.");
        }
        // Inline strings preserve leading zeroes, long IDs, and formula-like text.
        return '<c r="' + columns[column] + number + '" t="inlineStr"><is><t xml:space="preserve">' +
          xmlText(value) + "</t></is></c>";
      });
      return '<row r="' + number + '">' + entries.join("") + "</row>";
    });

    const zip = new JSZip();
    zip.file("[Content_Types].xml", declaration +
      '<Types xmlns="' + contentNs + '">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="' + xlsxType + '.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + xlsxType + '.worksheet+xml"/>' +
      "</Types>");
    zip.file("_rels/.rels", declaration + '<Relationships xmlns="' + packageRel + '">' +
      '<Relationship Id="rId1" Type="' + documentRel + '/officeDocument" Target="xl/workbook.xml"/>' +
      "</Relationships>");
    zip.file("xl/workbook.xml", declaration + '<workbook xmlns="' + spreadsheetNs + '" xmlns:r="' + documentRel +
      '"><sheets><sheet name="Table" sheetId="1" r:id="rId1"/></sheets></workbook>');
    zip.file("xl/_rels/workbook.xml.rels", declaration + '<Relationships xmlns="' + packageRel + '">' +
      '<Relationship Id="rId1" Type="' + documentRel + '/worksheet" Target="worksheets/sheet1.xml"/>' +
      "</Relationships>");
    zip.file("xl/worksheets/sheet1.xml", declaration + '<worksheet xmlns="' + spreadsheetNs + '"><dimension ref="A1:' +
      columns.at(-1) + rows.length + '"/><sheetData>' + cells.join("") + "</sheetData></worksheet>");
    return zip.generateAsync({ type: "blob", mimeType: xlsxType + ".sheet", compression: "DEFLATE" });
  }

  return { create };
})();
