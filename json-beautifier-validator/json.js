// Keep the original token spelling so formatting preserves numbers, escapes, and duplicate keys.
const jsonToken = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|[{}\[\],:]|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;
const jsonWhitespace = /[ \t\r\n]*/y;

function* jsonTokens(source) {
  let index = 0;
  while (index < source.length) {
    jsonWhitespace.lastIndex = index;
    jsonWhitespace.exec(source);
    index = jsonWhitespace.lastIndex;
    if (index === source.length) break;

    jsonToken.lastIndex = index;
    const match = jsonToken.exec(source);
    const text = match ? match[0] : source[index];
    yield { text, index, valid: Boolean(match) };
    index += text.length;
  }
  yield { text: "", index: source.length, valid: true };
}

function formatJSON(source, indent) {
  const output = [];
  let depth = 0;
  let previous = "";
  for (const { text } of jsonTokens(source)) {
    if (!text) break;
    const closes = text === "}" || text === "]";
    const followsOpening = previous === "{" || previous === "[";
    if (closes) depth -= 1;
    if (indent) {
      if (previous === ":") output.push(" ");
      if (previous === "," || (closes && !followsOpening) || (followsOpening && !closes)) {
        output.push("\n", indent.repeat(depth));
      }
    }
    output.push(text);
    if (text === "{" || text === "[") depth += 1;
    previous = text;
  }
  return output.join("");
}

function diagnoseJSON(source) {
  const frames = [{ kind: "document", state: "value" }];
  const issue = (index, message, suggestion) => ({ index, message, suggestion });
  const wordAt = /[A-Za-z_$][\w$-]*/y;
  const short = (text) => text.length > 32 ? text.slice(0, 29) + "…" : text;

  for (const { text, index, valid } of jsonTokens(source)) {
    const frame = frames.at(-1);
    const opening = text === "{" || text === "[";
    const closing = text === "}" || text === "]";
    const end = frame.kind === "object" ? "}" : "]";
    const string = valid && text.startsWith('"');
    const primitive = valid && /^(?:"|-|\d|true|false|null)/.test(text);
    wordAt.lastIndex = index;
    const word = text && !string ? wordAt.exec(source)?.[0] : "";
    const property = frame.key ? " after " + short(frame.key) : " after the property name";

    if (source.startsWith("//", index) || source.startsWith("/*", index)) {
      const marker = source.slice(index, index + 2);
      return issue(index, "Comments are not allowed in JSON", "Remove the comment starting with " + marker + ". To keep the note as data, use a quoted property such as \"note\": \"your comment\".");
    }
    if (!valid && text === '"') return diagnoseString(source, index);
    if (!valid && text === "'") {
      const singleQuoted = /'(?:[^'\\\r\n]|\\.)*'/y;
      singleQuoted.lastIndex = index;
      const original = singleQuoted.exec(source)?.[0];
      const example = original && original.length <= 34 && !original.includes("\\")
        ? " Write " + JSON.stringify(original.slice(1, -1)) + " here."
        : ' Replace the surrounding single quotes with double quotes, for example "name". Escape any double quote inside the text as \\".';
      return issue(index, "Single-quoted strings are not allowed", example.trim());
    }
    if (frame.state === "complete") {
      if (!text) return null;
      if (text === ";") return issue(index, "Unexpected semicolon", "Remove the semicolon after the JSON value. JSON values do not need a terminator.");
      return issue(index, "Extra text after the JSON value", "Keep one top-level value. To include several values, put them in an array separated by commas.");
    }
    if (frame.state === "colon") {
      if (text === "=") return issue(index, "Expected a colon, found =", "Replace = with a colon" + property + ". For example, write \"name\": \"Ada\".");
      if (text !== ":") return issue(index, "Missing colon", "Add a colon" + property + " and before its value. For example, write \"name\": \"Ada\".");
      frame.state = "value";
      continue;
    }
    if (closing && text !== end && frame.kind !== "document") {
      return issue(index, "Mismatched closing bracket", "Replace " + text + " with " + end + " to close the " + frame.kind + ".");
    }
    if (frame.state === "after") {
      if (text === end) frames.pop();
      else if (text === ",") {
        frame.comma = index;
        frame.state = frame.kind === "object" ? "key" : "value";
      }
      else if (!text) return issue(index, "Unclosed " + frame.kind, "Add " + end + " after the last value.");
      else if (text === ";") {
        return issue(index, "Unexpected semicolon", "Use a comma between " + (frame.kind === "object" ? "properties" : "array elements") + ", or remove the semicolon before " + end + ".");
      } else {
        const nextToken = string || word || primitive || opening ? " (" + short(word || text) + ")" : "";
        return issue(index, "Missing comma", "Add a comma before the next " + (frame.kind === "object" ? "property" : "array element") + nextToken + ", or add " + end + " to end the " + frame.kind + ".");
      }
      continue;
    }
    if (frame.state === "first-key" || frame.state === "key") {
      if (frame.state === "first-key" && text === end) frames.pop();
      else if (frame.state === "key" && text === end) {
        return issue(frame.comma, "Trailing comma", "Remove the comma before }, or add another property after it. An object ends like {\"a\": 1}.");
      } else if (string) {
        frame.key = text;
        frame.state = "colon";
      } else if (text === ",") {
        return issue(index, "Unexpected comma", "Remove this comma. Commas belong between two properties, for example {\"a\": 1, \"b\": 2}.");
      } else if (word) {
        return issue(index, "Unquoted property name", "Wrap " + short(word) + " in double quotes. For example, write " + JSON.stringify(short(word)) + ": 1.");
      } else if (primitive) {
        return issue(index, "Property names must be strings", "Put double quotes around the property name. For example, write " + JSON.stringify(short(text)) + ": 1.");
      } else if (!text && frame.state === "first-key") {
        return issue(index, "Unclosed object", "Add } for an empty object, or enter a double-quoted property name followed by a colon and value.");
      } else {
        return issue(index, "Expected a property name", 'Put property names in double quotes, for example "name": "Ada".');
      }
      continue;
    }
    if (frame.kind === "array" && text === "]") {
      if (frame.state === "first-value") {
        frames.pop();
        continue;
      }
      return issue(frame.comma, "Trailing comma", "Remove the comma before ], or add another value after it. An array ends like [1, 2].");
    }
    if (!text && frame.state === "first-value") {
      return issue(index, "Unclosed array", "Add ] for an empty array, or enter a value before the closing bracket.");
    }
    if (text === ",") {
      return frame.kind === "object"
        ? issue(index, "Missing property value", "Add a value before this comma. For example, write " + short(frame.key) + ": null if the property has no value.")
        : issue(index, "Unexpected comma", "Remove the extra comma or supply the missing element. Use null if you need to keep an empty position.");
    }
    if (frame.kind === "object" && (text === "}" || !text)) {
      return issue(index, "Missing property value", "Add a value for " + short(frame.key) + " after its colon. Use null if the property has no value.");
    }
    if (word && !["true", "false", "null"].includes(word)) {
      const replacements = new Map([
        ["true", "true"], ["false", "false"], ["null", "null"], ["none", "null"],
        ["undefined", "null"], ["nan", "null"], ["infinity", "null"],
      ]);
      const replacement = replacements.get(word.toLowerCase());
      if (replacement) {
        return issue(index, "Unsupported literal " + short(word), "Use " + replacement + " for a JSON value, or write " + JSON.stringify(short(word)) + " if you meant text.");
      }
      if (/^(?:tru?|fals?|fa|nul?|n)$/.test(word)) {
        const expected = ["true", "false", "null"].find((literal) => literal.startsWith(word));
        if (expected) return issue(index, "Incomplete literal", "Complete " + word + " as " + expected + ", or wrap it in double quotes if you meant text.");
      }
      return issue(index, "Unquoted value " + short(word), "Use " + JSON.stringify(short(word)) + " if you meant text. JSON only accepts true, false, and null as bare words.");
    }
    if (!primitive && (text === "-" || text === "+" || text === ".")) {
      const rest = source.slice(index, index + 10);
      if (rest.startsWith("-Infinity")) return issue(index, "Unsupported literal -Infinity", "Use null for a missing number, or encode the text as \"-Infinity\".");
      return issue(index, "Invalid number", "Start with a digit or a minus followed by a digit. Use 0.5 instead of .5, and 1 instead of +1.");
    }
    if (!opening && !primitive) {
      return issue(index, "Expected a JSON value", "Use a double-quoted string, a number, true, false, null, an object, or an array.");
    }
    if (primitive && /^-?\d/.test(text)) {
      const afterNumber = index + text.length;
      const next = source[afterNumber];
      if (next && /[\d.eE+-]/.test(next)) {
        const suggestion = /^-?0$/.test(text) && /\d/.test(next)
          ? "Remove the leading zero, or put the number in double quotes to keep it as text."
          : "Use a number such as -12, 0.5, or 1e3. Include digits after a decimal point or exponent.";
        return issue(afterNumber, "Invalid number", suggestion);
      }
    }
    frame.state = frame.kind === "document" ? "complete" : "after";
    if (opening) frames.push(text === "{"
      ? { kind: "object", state: "first-key" }
      : { kind: "array", state: "first-value" });
  }
  return null;
}

function diagnoseString(source, start) {
  for (let index = start + 1; index < source.length; index += 1) {
    const character = source[index];
    if (character.charCodeAt(0) < 32) {
      return { index, message: "Unescaped control character", suggestion: "Inside a string, write \\n for a newline, \\t for a tab, or use a Unicode escape such as \\u0001." };
    }
    if (character !== "\\") continue;
    const escaped = source[++index];
    if (!escaped) break;
    if (escaped === "u") {
      if (/^[0-9a-fA-F]{4}$/.test(source.slice(index + 1, index + 5))) {
        index += 4;
        continue;
      }
      return { index, message: "Invalid Unicode escape", suggestion: "Use four hexadecimal digits after \\u, for example \\u00E9." };
    }
    if (!'"\\/bfnrt'.includes(escaped)) {
      return { index, message: "Invalid escape sequence", suggestion: "Use a supported JSON escape or write \\\\ to include a literal backslash." };
    }
  }
  return { index: start, message: "Unclosed string", suggestion: "Add a closing double quote after the string." };
}

function buildJSONTree(source) {
  const frames = [];
  let root;
  for (const { text } of jsonTokens(source)) {
    if (!text) break;
    const parent = frames.at(-1);
    if (text === "}" || text === "]") {
      frames.pop();
      continue;
    }
    if (text === ":" || text === ",") continue;
    if (parent?.text === "{" && parent.nextKey === null) {
      parent.nextKey = text;
      continue;
    }
    const node = { text, key: parent?.nextKey ?? null };
    if (parent) {
      parent.children.push(node);
      parent.nextKey = null;
    } else {
      root = node;
    }
    if (text === "{" || text === "[") {
      node.children = [];
      node.nextKey = null;
      frames.push(node);
    }
  }
  return root;
}
