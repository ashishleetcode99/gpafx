import * as XLSX from "xlsx";

const LETTERS = ["A", "B", "C", "D"];
const DAY_FIRST = "dd-mm-yyyy";

const normalise = (header) => header.trim().toUpperCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "");

// Every column can also be written in Hindi: QUESTION_HINDI, OPTION_1_HI, "Hindi Question" and so on
const hindi = (names) => names.flatMap((n) => [`${n}_HINDI`, `${n}_HI`, `HINDI_${n}`]);

const QUESTION = ["QUESTION", "QUESTION_TEXT"];
const EXPLANATION = ["DESCRIPTION", "EXPLANATION", "SOLUTION"];
const OPTIONS = LETTERS.map((letter, i) => [`OPTION_${i + 1}`, `OPTION_${letter}`]);

// These describe the whole test, so they are filled in one row only
const TEST_COLUMNS = {
    startTime: ["TEST_START_TIME", "START_TIME", "START_DATE_TIME", "START_DATE_AND_TIME"],
    endTime: ["TEST_END_TIME", "END_TIME", "END_DATE_TIME", "END_DATE_AND_TIME"],
    duration: ["TEST_DURATION_MINUTES", "TEST_DURATION", "DURATION", "DURATION_MINUTES", "DURATION_IN_MINUTES", "DURATION_MIN"],
};
const TEST_COLUMN_NAMES = Object.values(TEST_COLUMNS).flat();
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const pad = (n) => String(n).padStart(2, "0");

/** The cell as a person sees it in Excel. Excel keeps 8:30 as 0.354166 and 25% as 0.25. */
function cellText(cell, date1904) {
    if (!cell || cell.v === undefined || cell.t === "e" || cell.t === "z") return "";
    if (cell.t !== "n") return String(cell.t === "d" ? cell.w ?? "" : cell.v).trim();
    // Excel shows this one in the computer's own order, which is day first in India
    if (cell.z === "m/d/yy h:mm") return XLSX.utils.format_cell({ t: "n", v: cell.v + (date1904 ? 1462 : 0), z: `${DAY_FIRST} hh:mm` });
    const general = !cell.z || cell.z === "General";
    return general ? String(Number(cell.v.toPrecision(15))) : String(cell.w ?? cell.v).trim();
}

// Display formats: h:mm and d-mmm are times and dates, but [Red]0.00 and 0" days" are not
const isDateFormat = (format = "") => format !== "General" && /[ymdhs]/i.test(format.replace(/"[^"]*"|\\.|\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, ""));
const isTimeOrDate = (cell) => cell?.t === "d" || (cell?.t === "n" && isDateFormat(cell.z));

/**
 * A typed date and time as the form's own "2026-12-25T10:30", or "" when it is not one.
 * Day comes first, as in India. No time zone is involved: the server reads it as India time.
 */
function parseDateTime(text) {
    const match = text.toUpperCase().match(/^(\d{1,4})[-/. ]([A-Z]+|\d{1,2})[-/. ,]+(\d{1,4})[ ,T]+(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([AP])?\.?(?:M\.?)?$/);
    if (!match) return "";
    const [, first, middle, last, hourText, minuteText, half] = match;
    const [yearText, dayText] = first.length === 4 ? [first, last] : [last, first];
    const year = Number(yearText) + (yearText.length === 2 ? 2000 : 0);
    const month = /\d/.test(middle) ? Number(middle) : MONTHS.indexOf(middle.slice(0, 3)) + 1;
    const day = Number(dayText);
    let hour = Number(hourText);
    if (half && (hour < 1 || hour > 12)) return "";
    if (half) hour = (hour % 12) + (half === "P" ? 12 : 0);
    const date = new Date(Date.UTC(year, month - 1, day));
    const isRealDate = year >= 2000 && year < 2100 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
    return isRealDate && hour < 24 && Number(minuteText) < 60 ? `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${minuteText}` : "";
}

function readDateTime(cell, date1904) {
    if (cell.t !== "n") return parseDateTime(cellText(cell, date1904));
    // Excel counts days, so a value under 1 is a time without a date, and without "h" there is no time
    if (cell.v < 1 || !isDateFormat(cell.z) || !/h/i.test(cell.z)) return "";
    const toTheMinute = Math.round(cell.v * 1440) / 1440 + (date1904 ? 1462 : 0);
    return XLSX.utils.format_cell({ t: "n", v: toTheMinute, z: 'yyyy-mm-dd"T"hh:mm' });
}

/** Whole minutes from 90, "90 min" or 1:30, or "" when it is none of these. */
function readMinutes(cell, date1904) {
    if (cell.t === "n" && isDateFormat(cell.z)) return cell.v < 1 ? String(Math.round(cell.v * 1440)) : "";
    const match = cellText(cell, date1904).match(/^(?:(\d{1,2}):([0-5]\d)|(\d{1,4})\s*(?:m|min|mins|minutes?)?)$/i);
    const minutes = match ? (match[3] ? Number(match[3]) : Number(match[1]) * 60 + Number(match[2])) : 0;
    return minutes > 0 ? String(minutes) : "";
}

/** The test's own times. `unreadable` lists what was filled in but could not be understood. */
function readTestSettings(rows, date1904) {
    const settings = {};
    const unreadable = [];
    for (const [field, names] of Object.entries(TEST_COLUMNS)) {
        const row = rows.find(({ cells }) => names.some((name) => cells.has(name)));
        if (!row) continue;
        const column = names.find((name) => row.cells.has(name));
        const cell = row.cells.get(column);
        const value = field === "duration" ? readMinutes(cell, date1904) : readDateTime(cell, date1904);
        if (value) settings[field] = value;
        else unreadable.push(`${column} "${cellText(cell, date1904)}"`);
    }
    return { settings, unreadable };
}

/** "2026-12-25T10:30" as 25 Dec 2026, 10:30 AM. The month is a word, so day and month cannot be mixed up. */
export function formatTestTime(value) {
    const [year, month, day, hour, minute] = value.split(/[-T:]/).map(Number);
    const monthName = MONTHS[month - 1];
    return `${day} ${monthName[0]}${monthName.slice(1).toLowerCase()} ${year}, ${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? "AM" : "PM"}`;
}

function readRows(ws, date1904) {
    const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
    const cellAt = (r, c) => ws[XLSX.utils.encode_cell({ r, c })];
    const columns = new Map();
    for (let c = range.s.c; c <= range.e.c; c += 1) {
        const name = normalise(cellText(cellAt(range.s.r, c), date1904));
        if (name && !columns.has(name)) columns.set(name, c);
    }
    const rows = [];
    for (let r = range.s.r + 1; r <= range.e.r; r += 1) {
        const filled = [...columns].map(([name, c]) => [name, cellAt(r, c)]).filter(([, cell]) => cellText(cell, date1904) !== "");
        if (filled.length) rows.push({ rowNumber: r + 1, cells: new Map(filled) });
    }
    return rows;
}

/** Position of the right option, or -1 when the row does not say. */
function findCorrect(flags, answer, options) {
    const flagged = flags.findIndex((f) => ["yes", "true"].includes(f.toLowerCase()));
    if (flagged !== -1 || !answer) return flagged;
    const wanted = answer.toLowerCase();
    return options.findIndex((option, i) => wanted === LETTERS[i].toLowerCase() || wanted === String(i + 1) || wanted === option.toLowerCase());
}

/**
 * Reads the first sheet of a question file.
 * `timeCells` lists cells that Excel stored as a time or date, and `rowsWithoutAnswer` the
 * rows whose right option is unknown, so the teacher can check both. `settings` holds the
 * test's own start time, end time and duration, each only when the file has it.
 */
export function parseQuestionSheet(data, defaultSection) {
    const wb = XLSX.read(data, { type: "array", cellNF: true, dateNF: DAY_FIRST });
    const date1904 = Boolean(wb.Workbook?.WBProps?.date1904);
    const timeCells = [];
    const rowsWithoutAnswer = [];

    const rows = readRows(wb.Sheets[wb.SheetNames[0]], date1904);
    const questionRows = rows.filter(({ cells }) => [...cells.keys()].some((name) => !TEST_COLUMN_NAMES.includes(name)));

    const used = new Set([...TEST_COLUMN_NAMES, "CORRECT_ANSWER", "CORRECT_OPTION", "ANSWER"]);

    const questions = questionRows.map(({ rowNumber, cells }, idx) => {
        const text = (names) => {
            names.forEach((n) => used.add(n));
            const cell = names.map((n) => cells.get(n)).find(Boolean);
            const value = cellText(cell, date1904);
            if (isTimeOrDate(cell)) timeCells.push({ rowNumber, value });
            return value;
        };
        const number = (names, fallback) => {
            const cell = names.map((n) => cells.get(n)).find(Boolean);
            const value = Number(cell?.v);
            return cell && Number.isFinite(value) ? value : fallback;
        };

        const options = OPTIONS.map(text);
        const optionsHi = OPTIONS.map((names) => text(hindi(names)));
        const textHi = text(hindi(QUESTION));
        const answer = cellText(cells.get("CORRECT_ANSWER") ?? cells.get("CORRECT_OPTION") ?? cells.get("ANSWER"), date1904);
        const flags = OPTIONS.map((_, i) => cellText(cells.get(`OPTION_${i + 1}_IS_CORRECT`), date1904));
        const shown = options.map((option, i) => option || optionsHi[i]);
        const correct = findCorrect(flags, answer, shown);
        if (correct === -1) rowsWithoutAnswer.push(rowNumber);

        return {
            section: text(["SECTION", "TOPIC_NAME", "UNIT"]) || defaultSection,
            text: text(QUESTION) || textHi || `Question ${idx + 1}`,
            ...Object.fromEntries(LETTERS.map((l, i) => [`option${l}`, shown[i] || `Option ${l}`])),
            correct: Math.max(0, correct),
            marks: number(["MAX_MARKS", "MARKS"], 1) || 1,
            negativeMarks: number(["NEGATIVE_MARKS"], 0.25),
            explanation: text(EXPLANATION),
            imageUrl: text(["IMAGE_URL", "DIAGRAM_URL", "DIAGRAM"]),
            textHi,
            ...Object.fromEntries(LETTERS.map((l, i) => [`option${l}Hi`, optionsHi[i]])),
            explanationHi: text(hindi(EXPLANATION)),
        };
    });
    // A time that has no place in a test would otherwise disappear without a word
    const unusedTimeColumns = [...new Set(rows.flatMap(({ cells }) => [...cells].filter(([name, cell]) => !used.has(name) && isTimeOrDate(cell)).map(([name]) => name)))];
    return { questions, timeCells, unusedTimeColumns, rowsWithoutAnswer, ...readTestSettings(rows, date1904) };
}

/** One row per question, with the same columns as the template, so an export can be imported again. */
export function questionSheetRows(questions, defaultSection, settings = {}) {
    return questions.map((q, row) => ({
        TEST_START_TIME: row === 0 && settings.startTime ? formatTestTime(settings.startTime) : "",
        TEST_END_TIME: row === 0 && settings.endTime ? formatTestTime(settings.endTime) : "",
        TEST_DURATION_MINUTES: row === 0 && settings.duration ? Number(settings.duration) : "",
        QUESTION_TYPE: "SCQ",
        DIFFICULTY_LEVEL: "MEDIUM",
        MAX_MARKS: q.marks,
        NEGATIVE_MARKS: q.negativeMarks,
        SECTION: q.section || defaultSection,
        TOPIC_NAME: q.section || defaultSection,
        TOPIC_ID: 1,
        QUESTION: q.text,
        QUESTION_HINDI: q.textHi || "",
        DESCRIPTION: q.explanation || "",
        DESCRIPTION_HINDI: q.explanationHi || "",
        CORRECT_ANSWER: q[`option${LETTERS[q.correct]}`] || q.optionA,
        ...Object.fromEntries(LETTERS.flatMap((l, i) => [
            [`OPTION_${i + 1}`, q[`option${l}`]],
            [`OPTION_${i + 1}_HINDI`, q[`option${l}Hi`] || ""],
            [`OPTION_${i + 1}_IS_CORRECT`, q.correct === i ? "yes" : "no"],
        ])),
    }));
}

export function downloadQuestionSheet(questions, defaultSection, settings, fileName) {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(questionSheetRows(questions, defaultSection, settings)), "Sheet1");
    XLSX.writeFile(wb, fileName);
}
