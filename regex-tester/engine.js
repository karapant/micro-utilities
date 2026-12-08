"use strict";

function testPattern({ pattern, flags, source, replacement }) {
  const expression = new RegExp(pattern, flags);
  const matches = [];
  const output = [];
  let previous = 0;
  let length = 0;
  let count = 0;
  const outputLimit = 500000;
  const matchLimit = 200;
  const plainPlaceholder = /\$([$&`']|\d{1,2})/g;
  const namedPlaceholder = /\$([$&`']|\d{1,2}|<[^>]*>)/g;
  const overflow = Symbol();

  function resolveToken(match, token, key) {
    if (key === "$") return "$";
    if (key === "&") return match[0];
    if (key === "`") return source.slice(0, match.index);
    if (key === "'") return source.slice(match.index + match[0].length);
    if (key.startsWith("<")) return match.groups[key.slice(1, -1)] ?? "";
    const number = Number(key);
    if (number > 0 && number < match.length) return match[number] ?? "";
    const first = Number(key[0]);
    if (key.length === 2 && first > 0 && first < match.length) return (match[first] ?? "") + key[1];
    return token;
  }

  function appendReplacement(match, before) {
    length += before.length + replacement.length;
    try {
      const placeholders = match.groups ? namedPlaceholder : plainPlaceholder;
      const replaced = replacement.replace(placeholders, (token, key) => {
        const value = resolveToken(match, token, key);
        length += value.length - token.length;
        if (length > outputLimit + replacement.length) throw overflow;
        return value;
      });
      if (length <= outputLimit) output.push(before, replaced);
    } catch (error) {
      if (error !== overflow) throw error;
      length = outputLimit + 1;
    }
  }

  const previewGroup = (value) => value === undefined || value.length <= 200 ? value : value.slice(0, 200) + "…";
  for (let match = expression.exec(source); match; match = expression.exec(source)) {
    count++;
    if (matches.length < matchLimit) {
      matches.push({
        index: match.index,
        end: match.index + match[0].length,
        groups: match.slice(1).map(previewGroup),
        named: Object.entries(match.groups || {}).map(([name, value]) => [name, previewGroup(value)])
      });
    }
    if (length <= outputLimit) appendReplacement(match, source.slice(previous, match.index));
    previous = match.index + match[0].length;
    if (!expression.global) break;
    if (match[0] === "") {
      const wide = (expression.unicode || expression.unicodeSets) && source.codePointAt(expression.lastIndex) > 0xffff;
      expression.lastIndex += wide ? 2 : 1;
    }
  }

  const tail = source.slice(previous);
  return {
    count,
    matches,
    result: length + tail.length <= outputLimit ? output.join("") + tail : null
  };
}
