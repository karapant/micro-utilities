"use strict";

const TableFormats = (() => {
  function parseRows(input, delimiter, limit = Infinity) {
    const rows = [];
    let row = [];
    let value = "";
    let quoted = false;
    let closed = false;

    for (let index = 0; index < input.length; index++) {
      const character = input[index];
      if (quoted) {
        if (character !== '"') {
          value += character;
        } else if (input[index + 1] === '"') {
          value += '"';
          index++;
        } else {
          quoted = false;
          closed = true;
        }
      } else if (character === delimiter || character === "\n") {
        row.push(value);
        value = "";
        closed = false;
        if (character === "\n") {
          rows.push(row);
          if (rows.length === limit) return rows;
          row = [];
        }
      } else if (closed) {
        if (character !== " " && character !== "\t") {
          throw new Error("Unexpected text after a closing quote in record " + (rows.length + 1) + ".");
        }
      } else if (character === '"' && value === "") {
        quoted = true;
      } else {
        value += character;
      }
    }

    if (quoted) throw new Error("Missing closing quote in record " + (rows.length + 1) + ".");
    if (closed || value || row.length) rows.push([...row, value]);
    return rows;
  }

  function detectDelimiter(input) {
    let choice = ",";
    let bestScore = 0;
    for (const delimiter of [",", "\t", ";", "|"]) {
      let rows;
      try {
        rows = parseRows(input, delimiter, 20).filter((row) => row.length > 1 || row[0] !== "");
      } catch {
        continue;
      }

      const counts = new Map();
      for (const { length } of rows) {
        if (length > 1) counts.set(length, (counts.get(length) || 0) + 1);
      }
      for (const [width, occurrences] of counts) {
        const score = occurrences / rows.length * 100 + Math.min(width, 50) / 100;
        if (score > bestScore) {
          bestScore = score;
          choice = delimiter;
        }
      }
    }
    return choice;
  }

  function parse(text, delimiter) {
    const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    if (!input) throw new Error("The input is empty.");
    delimiter = delimiter === "auto" ? detectDelimiter(input) : delimiter;
    const rows = parseRows(input, delimiter);
    const columns = rows.reduce((width, row) => Math.max(width, row.length), 0);
    const uneven = rows.filter((row) => row.length !== rows[0].length).length;
    return { rows, columns, uneven, delimiter };
  }

  const latexCharacters = {
    "\\": "\\textbackslash{}",
    "{": "\\{", "}": "\\}", "#": "\\#", "$": "\\$", "%": "\\%",
    "&": "\\&", "_": "\\_", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}",
  };

  function latexCell(value, heading) {
    const lines = value.split("\n").map((line) => {
      const escaped = line.replace(/[\\{}#$%&_^~]/g, (character) => latexCharacters[character]);
      return heading ? "\\textbf{" + escaped + "}" : escaped;
    });
    return lines.length === 1 ? lines[0] : "\\shortstack[l]{" + lines.join(" \\\\ ") + "}";
  }

  function latex(table) {
    const lines = ["\\begin{tabular}{" + "l".repeat(table.columns) + "}", "  \\hline"];
    if (table.headers) {
      lines.push("  " + table.headers.map((value) => latexCell(value, true)).join(" & ") + " \\\\", "  \\hline");
    }
    for (const row of table.rows) {
      lines.push("  " + row.map((value) => latexCell(value, false)).join(" & ") + " \\\\");
    }
    if (table.rows.length) lines.push("  \\hline");
    return [...lines, "\\end{tabular}", ""].join("\n");
  }

  function markdownCell(value) {
    return value
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/[\\|*_~\x60\[\]!]/g, "\\$&").replace(/\n/g, "<br>");
  }

  function markdown(table) {
    const line = (row) => "| " + row.map(markdownCell).join(" | ") + " |";
    const headings = table.headers || Array.from({ length: table.columns }, (_, index) => "Column " + (index + 1));
    return [line(headings), line(headings.map(() => "---")), ...table.rows.map(line), ""].join("\n");
  }

  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : null;
  const wide = /[\u1100-\u115f\u2329\u232a\u2e80-\u303e\u3040-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff01-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]/u;

  function displayWidth(text) {
    const graphemes = segmenter ? Array.from(segmenter.segment(text), ({ segment }) => segment) : Array.from(text);
    return graphemes.reduce((length, grapheme) => {
      if (/^[\p{Mark}\u200d]+$/u.test(grapheme)) return length;
      return length + (wide.test(grapheme) || /[\p{Emoji_Presentation}\uFE0F\u20e3]/u.test(grapheme) ? 2 : 1);
    }, 0);
  }

  function allRows(table) {
    return table.headers ? [table.headers, ...table.rows] : table.rows;
  }

  function ascii(table) {
    const rows = allRows(table).map((row) => row.map((value) => value
      .replace(/\t/g, "    ")
      .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, (character) =>
        "\\x" + character.charCodeAt(0).toString(16).padStart(2, "0"))
      .split("\n").map((text) => ({ text, width: displayWidth(text) }))));
    const widths = Array(table.columns).fill(1);
    for (const row of rows) {
      row.forEach((lines, index) => {
        for (const line of lines) widths[index] = Math.max(widths[index], line.width);
      });
    }
    const border = "+" + widths.map((width) => "-".repeat(width + 2)).join("+") + "+";
    const output = [border];
    rows.forEach((row) => {
      const height = row.reduce((max, lines) => Math.max(max, lines.length), 1);
      for (let line = 0; line < height; line++) {
        const cells = row.map((lines, column) => {
          const { text, width } = lines[line] || { text: "", width: 0 };
          return text + " ".repeat(widths[column] - width);
        });
        output.push("| " + cells.join(" | ") + " |");
      }
      output.push(border);
    });
    return output.join("\n") + "\n";
  }

  function tsv(table) {
    const escape = (value) => /[\t\n"]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
    return allRows(table).map((row) => row.map(escape).join("\t")).join("\n") + "\n";
  }

  function json(table) {
    return JSON.stringify({ headers: table.headers, rows: table.rows }, null, 2) + "\n";
  }

  const exports = {
    latex: { extension: "tex", type: "application/x-tex", format: latex },
    markdown: { extension: "md", type: "text/markdown", format: markdown },
    ascii: { extension: "txt", type: "text/plain", format: ascii },
    tsv: { extension: "tsv", type: "text/tab-separated-values", format: tsv },
    json: { extension: "json", type: "application/json", format: json },
  };

  return { parse, allRows, exports };
})();
