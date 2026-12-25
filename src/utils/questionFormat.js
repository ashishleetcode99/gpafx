// Bold and italic inside question text. The text stays a plain string with [b]...[/b] and [i]...[/i]
// around the formatted part, so Excel sheets, the question bank and old questions need no change.
// A marker without its partner, such as arr[i], is ordinary text.

/** Every character of the text without its markers, as { char, bold, italic, at }; at is its place in the raw text. */
function readChars(text) {
  const markers = [...text.matchAll(/\[(\/?)([bi])\]/gi)].map((m) => ({
    at: m.index,
    end: m.index + m[0].length,
    closes: m[1] === "/",
    key: m[2].toLowerCase(),
  }));
  const paired = new Map();
  markers.forEach((marker, i) => {
    if (marker.closes) return;
    const next = markers.slice(i + 1).find((m) => m.key === marker.key);
    if (next?.closes) paired.set(marker.at, marker).set(next.at, next);
  });

  const chars = [];
  const on = { b: false, i: false };
  let at = 0;
  while (at < text.length) {
    const marker = paired.get(at);
    if (marker) {
      on[marker.key] = !marker.closes;
      at = marker.end;
    } else {
      chars.push({ char: text[at], bold: on.b, italic: on.i, at });
      at += 1;
    }
  }
  return chars;
}

/** The text as pieces of one style each: [{ text, bold, italic }]. */
export function formatRuns(text) {
  const runs = [];
  for (const { char, bold, italic } of readChars(String(text ?? ""))) {
    const last = runs[runs.length - 1];
    if (last && last.bold === bold && last.italic === italic) last.text += char;
    else runs.push({ text: char, bold, italic });
  }
  return runs;
}

/** The text without its bold and italic markers, for searching. */
export const plainText = (text) => formatRuns(text).map((run) => run.text).join("");

/**
 * Turns bold or italic on for the selected part, or off when all of it already has that style.
 * With only a cursor, the word it is in is used. Returns null when there is nothing to format.
 */
export function toggleFormat(text, start, end, style) {
  const chars = readChars(text);
  const isSpace = (i) => /\s/.test(chars[i].char);
  const placeOf = (raw) => {
    const i = chars.findIndex((c) => c.at >= raw);
    return i === -1 ? chars.length : i;
  };
  let from = placeOf(start);
  let to = placeOf(end);
  if (from === to) {
    while (from > 0 && !isSpace(from - 1)) from -= 1;
    while (to < chars.length && !isSpace(to)) to += 1;
  }
  while (from < to && isSpace(from)) from += 1;
  while (to > from && isSpace(to - 1)) to -= 1;
  if (from === to) return null;

  const turnOn = !chars.slice(from, to).every((c) => c[style]);
  for (let i = from; i < to; i += 1) chars[i][style] = turnOn;

  let out = "";
  let bold = false;
  let italic = false;
  const switchTo = (nextBold, nextItalic) => {
    if (italic && !nextItalic) out += "[/i]";
    if (bold && !nextBold) out += "[/b]";
    if (!bold && nextBold) out += "[b]";
    if (!italic && nextItalic) out += "[i]";
    bold = nextBold;
    italic = nextItalic;
  };
  let selectionStart = 0;
  let selectionEnd = 0;
  chars.forEach((c, i) => {
    switchTo(c.bold, c.italic);
    if (i === from) selectionStart = out.length;
    out += c.char;
    if (i === to - 1) selectionEnd = out.length;
  });
  switchTo(false, false);
  return { text: out, start: selectionStart, end: selectionEnd };
}
