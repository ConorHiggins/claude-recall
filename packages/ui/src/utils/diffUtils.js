export function computeDiff(oldStr, newStr) {
  const oldLines = (oldStr || '').split('\n');
  const newLines = (newStr || '').split('\n');
  const result = [];
  const maxLen = Math.max(oldLines.length, newLines.length);
  for (let i = 0; i < maxLen; i++) {
    const o = oldLines[i];
    const n = newLines[i];
    if (o === undefined) result.push({ type: 'add', line: n });
    else if (n === undefined) result.push({ type: 'remove', line: o });
    else if (o === n) result.push({ type: 'same', line: o });
    else {
      result.push({ type: 'remove', line: o });
      result.push({ type: 'add', line: n });
    }
  }
  return result;
}
