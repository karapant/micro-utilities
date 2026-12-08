const TextDiff = (() => {
  function lines(text) {
    return text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  }

  // Myers' shortest edit script. Keep the frontier at each depth for backtracking.
  function findMatches(before, after, offset, beforeEnd, afterEnd, maxDepth) {
    const width = beforeEnd - offset;
    const height = afterEnd - offset;
    const trace = [];
    let remaining = 2_000_000;
    for (let depth = 0; depth <= Math.min(maxDepth, width + height); depth++) {
      const current = new Int32Array(depth * 2 + 1);
      const previous = trace[depth - 1];
      for (let diagonal = -depth; diagonal <= depth; diagonal += 2) {
        let x = 0;
        if (depth > 0) {
          const index = diagonal + depth;
          x = diagonal === -depth || (diagonal !== depth && previous[index - 2] < previous[index])
            ? previous[index]
            : previous[index - 2] + 1;
        }
        let y = x - diagonal;
        while (x < width && y < height && before[offset + x] === after[offset + y]) {
          if (--remaining === 0) return null;
          x++;
          y++;
        }
        current[diagonal + depth] = x;
        if (x >= width && y >= height) {
          return backtrack(trace, x, y, offset);
        }
      }
      trace.push(current);
    }
    return null;
  }

  function backtrack(trace, x, y, offset) {
    const matches = [];
    for (let depth = trace.length; depth > 0; depth--) {
      const previous = trace[depth - 1];
      const diagonal = x - y;
      const index = diagonal + depth;
      const down = diagonal === -depth || (diagonal !== depth && previous[index - 2] < previous[index]);
      const priorDiagonal = diagonal + (down ? 1 : -1);
      const priorX = previous[priorDiagonal + depth - 1];
      const priorY = priorX - priorDiagonal;
      while (x > priorX && y > priorY) matches.push([offset + --x, offset + --y]);
      x = priorX;
      y = priorY;
    }
    while (x > 0 && y > 0) matches.push([offset + --x, offset + --y]);
    return matches.reverse();
  }

  function diff(before, after, maxDepth) {
    let start = 0;
    let beforeEnd = before.length;
    let afterEnd = after.length;
    while (start < beforeEnd && start < afterEnd && before[start] === after[start]) start++;
    while (beforeEnd > start && afterEnd > start && before[beforeEnd - 1] === after[afterEnd - 1]) {
      beforeEnd--;
      afterEnd--;
    }

    let matches = [];
    if (start < beforeEnd && start < afterEnd) {
      // A wholly replaced block needs no search, even if it is large.
      const keys = new Set(before.slice(start, beforeEnd));
      let shared = false;
      for (let i = start; i < afterEnd && !shared; i++) shared = keys.has(after[i]);
      if (shared) matches = findMatches(before, after, start, beforeEnd, afterEnd, maxDepth);
    }

    const runs = [];
    function add(equal, from, to, newFrom, newTo) {
      if (from === to && newFrom === newTo) return;
      const last = runs.at(-1);
      if (last?.equal === equal) {
        last.to = to;
        last.newTo = newTo;
      } else {
        runs.push({ equal, from, to, newFrom, newTo });
      }
    }

    add(true, 0, start, 0, start);
    let x = start;
    let y = start;
    for (const [oldIndex, newIndex] of matches ?? []) {
      add(false, x, oldIndex, y, newIndex);
      x = oldIndex + 1;
      y = newIndex + 1;
      add(true, oldIndex, x, newIndex, y);
    }
    add(false, x, beforeEnd, y, afterEnd);
    add(true, beforeEnd, before.length, afterEnd, after.length);
    return { runs, simplified: matches === null };
  }

  function compare(original, modified, ignoreWhitespace = false) {
    const before = lines(original);
    const after = lines(modified);
    // Keep line endings significant even when spaces and tabs are ignored.
    const normalize = line => line.replace(/[^\S\n]/gu, '');
    const { runs, simplified } = diff(
      ignoreWhitespace ? before.map(normalize) : before,
      ignoreWhitespace ? after.map(normalize) : after,
      700
    );
    let added = 0;
    let removed = 0;
    let unchanged = 0;
    for (const run of runs) {
      if (run.equal) {
        unchanged += run.to - run.from;
      } else {
        added += run.newTo - run.newFrom;
        removed += run.to - run.from;
      }
    }
    return { before, after, runs, added, removed, unchanged, simplified };
  }

  function inline(before, after) {
    if (before === undefined || after === undefined || before.length + after.length > 700) return null;
    const oldChars = Array.from(before.replace(/\n$/, ''));
    const newChars = Array.from(after.replace(/\n$/, ''));
    const { runs } = diff(oldChars, newChars, 90);
    if (!runs.some(run => run.equal) || !runs.some(run => !run.equal)) return null;
    return [
      runs.map(run => ({ changed: !run.equal, text: oldChars.slice(run.from, run.to).join('') })),
      runs.map(run => ({ changed: !run.equal, text: newChars.slice(run.newFrom, run.newTo).join('') }))
    ];
  }

  function unified(result) {
    const { before, after, runs, added, removed } = result;
    if (!added && !removed) return '';
    const patch = [
      '--- original\n', '+++ modified\n',
      `@@ -${before.length ? 1 : 0},${before.length} +${after.length ? 1 : 0},${after.length} @@\n`
    ];
    function append(prefix, source, start, end) {
      for (let i = start; i < end; i++) {
        const line = source[i];
        patch.push(prefix, line);
        if (!line.endsWith('\n')) patch.push('\n\\ No newline at end of file\n');
      }
    }
    for (const run of runs) {
      if (run.equal) {
        append(' ', before, run.from, run.to);
      } else {
        append('-', before, run.from, run.to);
        append('+', after, run.newFrom, run.newTo);
      }
    }
    return patch.join('');
  }

  return { lines, compare, inline, unified };
})();

if (typeof module !== 'undefined') module.exports = TextDiff;
