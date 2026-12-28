export function jsonSlice(text: string, start: number) {
  let depth = 0,
    quoted = false,
    escape = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (escape) escape = false;
      else if (c === '\\') escape = true;
      else if (c === '"') quoted = false;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (!depth) return text.slice(start, i + 1);
    }
  }
  throw Error('The planner page has incomplete build data.');
}
