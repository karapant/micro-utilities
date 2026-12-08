"use strict";

const unicodeInspector = (() => {
  const encoder = new TextEncoder();
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : undefined;
  const controlNames = [
    "NULL", "START OF HEADING", "START OF TEXT", "END OF TEXT", "END OF TRANSMISSION",
    "ENQUIRY", "ACKNOWLEDGE", "BELL", "BACKSPACE", "CHARACTER TABULATION", "LINE FEED",
    "LINE TABULATION", "FORM FEED", "CARRIAGE RETURN", "SHIFT OUT", "SHIFT IN",
    "DATA LINK ESCAPE", "DEVICE CONTROL ONE", "DEVICE CONTROL TWO", "DEVICE CONTROL THREE",
    "DEVICE CONTROL FOUR", "NEGATIVE ACKNOWLEDGE", "SYNCHRONOUS IDLE", "END OF TRANSMISSION BLOCK",
    "CANCEL", "END OF MEDIUM", "SUBSTITUTE", "ESCAPE", "INFORMATION SEPARATOR FOUR",
    "INFORMATION SEPARATOR THREE", "INFORMATION SEPARATOR TWO", "INFORMATION SEPARATOR ONE"
  ];
  const shortNames = new Map([
    [0x00, "NUL"], [0x09, "TAB"], [0x0A, "LF"], [0x0D, "CR"], [0x1B, "ESC"],
    [0x20, "SP"], [0x7F, "DEL"], [0x85, "NEL"], [0xA0, "NBSP"], [0xAD, "SHY"],
    [0x200B, "ZWSP"], [0x200C, "ZWNJ"], [0x200D, "ZWJ"], [0x2028, "LS"], [0x2029, "PS"],
    [0x202F, "NNBSP"], [0x2060, "WJ"], [0xFEFF, "BOM"]
  ]);
  const asciiEquivalents = new Map(Object.entries({
    "“": '"', "”": '"', "„": '"', "‟": '"', "«": '"', "»": '"', "″": '"',
    "‘": "'", "’": "'", "‚": "'", "‛": "'", "‹": "'", "›": "'", "′": "'",
    "‐": "-", "‑": "-", "‒": "-", "–": "-", "—": "--", "―": "--", "−": "-",
    "•": "*", "·": "*", "×": "x", "÷": "/", "⁄": "/",
    "Æ": "AE", "æ": "ae", "Œ": "OE", "œ": "oe", "ß": "ss", "ẞ": "SS",
    "Ø": "O", "ø": "o", "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "Ð": "D", "ð": "d",
    "Þ": "Th", "þ": "th", "ı": "i"
  }));
  const lookalikes = new Map();
  for (const [ascii, characters] of Object.entries({
    A: "ΑА", B: "ΒВ", C: "ϹС", E: "ΕЕ", H: "ΗН", I: "ΙІӀ", J: "Ј", K: "ΚК",
    M: "ΜМ", N: "Ν", O: "ΟОՕ", P: "ΡР", S: "Ѕ", T: "ΤТ", X: "ΧХ", Y: "ΥҮ", Z: "Ζ",
    a: "аɑ", c: "сϲ", d: "ԁ", e: "е", h: "һ", i: "і", j: "ј", k: "κ", o: "οоօ", p: "рρ",
    s: "ѕ", v: "νѵ", x: "х", y: "уγ", "0": "ΟО"
  })) {
    for (const character of characters) {
      lookalikes.set(character, [...(lookalikes.get(character) || []), ascii]);
    }
  }

  function nameOf(character, point) {
    if (point < controlNames.length) return controlNames[point];
    if (point === 0x7F) return "DELETE";
    if (point === 0x85) return "NEXT LINE";
    const name = unicodeNames[point];
    if (name) return name;
    const range = unicodeNameRanges.find(([start, end]) => point >= start && point <= end);
    if (range) return range[2] + point.toString(16).toUpperCase();
    if (/\p{Cs}/u.test(character)) return "UNPAIRED UTF-16 SURROGATE";
    if (/\p{Co}/u.test(character)) return "PRIVATE-USE CHARACTER";
    if (/\p{Noncharacter_Code_Point}/u.test(character)) return "NONCHARACTER CODE POINT";
    if (/\p{Cc}/u.test(character)) return "CONTROL CHARACTER";
    if (/\p{Cn}/u.test(character)) return "UNASSIGNED CODE POINT";
    return "NAME UNAVAILABLE";
  }

  function describe(character) {
    const point = character.codePointAt(0);
    const hex = point.toString(16).toUpperCase().padStart(4, "0");
    const flags = [];
    const hidden = /[\p{Default_Ignorable_Code_Point}\p{Cf}]/u.test(character);
    const control = /\p{Cc}/u.test(character);
    const whitespace = /\p{White_Space}/u.test(character);
    const surrogate = /\p{Cs}/u.test(character);
    if (/\p{Bidi_Control}/u.test(character)) flags.push("Bidirectional control");
    else if (hidden) flags.push("Invisible or formatting character");
    if (control) flags.push("Control character");
    else if (whitespace && point !== 0x20) flags.push("Non-ASCII whitespace");
    if (surrogate) flags.push("Encoded as U+FFFD in UTF-8");
    if (point > 0x7F && /\p{Quotation_Mark}/u.test(character)) flags.push("Typographic quote");
    if (/[‐‑‒–—―−]/u.test(character)) flags.push("Looks like ASCII hyphen (-)");
    const ascii = lookalikes.get(character);
    const compatible = character.normalize("NFKC");
    if (ascii) flags.push("Looks like " + ascii.map((lookalike) => "“" + lookalike + "”").join(" or "));
    else if (point > 0x7F && /^[!-~]$/.test(compatible)) flags.push("Compatibility form of “" + compatible + "”");

    const placeholder = hidden || control || whitespace || surrogate;
    const glyph = placeholder ? shortNames.get(point) ||
      (hidden ? "FMT" : control ? "CTL" : whitespace ? "WS" : "UTF-16") :
      /\p{M}/u.test(character) ? "◌" + character : character;
    return {
      character, name: nameOf(character, point), code: "U+" + hex, glyph, placeholder, flags,
      escape: point <= 0xFFFF ? "\\u" + hex : "\\u{" + hex + "}"
    };
  }

  function inspect(text) {
    const rows = [];
    const lookup = new Map();
    let offset = 0;
    let flagged = 0;
    for (const character of text) {
      if (!lookup.has(character)) lookup.set(character, describe(character));
      const info = lookup.get(character);
      if (info.flags.length) flagged++;
      rows.push({ info, position: rows.length + 1, offset });
      offset += character.length;
    }
    let graphemes;
    if (segmenter) {
      graphemes = 0;
      for (const cluster of segmenter.segment(text)) graphemes++;
    }
    return { rows, graphemes, flagged, bytes: encoder.encode(text).length };
  }

  function utf8(character) {
    return Array.from(encoder.encode(character), (byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join(" ");
  }

  function toAscii(text) {
    let value = "";
    let substitutions = 0;
    for (const item of segmenter ? segmenter.segment(text) : text) {
      const cluster = typeof item === "string" ? item : item.segment;
      let unsupported = false;
      for (const character of asciiEquivalents.get(cluster) ?? cluster.normalize("NFKD")) {
        const equivalent = asciiEquivalents.get(character);
        if (equivalent !== undefined) value += equivalent;
        else if (/[\x20-\x7e\t\n\r]/.test(character)) value += character;
        else if (/[\u0085\u2028\u2029]/.test(character)) value += "\n";
        else if (/\p{White_Space}/u.test(character)) value += " ";
        else if (!/[\p{Default_Ignorable_Code_Point}\p{M}\p{Cf}\p{Cc}]/u.test(character)) unsupported = true;
      }
      if (unsupported) {
        value += "?";
        substitutions++;
      }
    }
    return { value, substitutions };
  }

  return { inspect, utf8, toAscii };
})();
