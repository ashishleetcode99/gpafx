// Turns a saved test into the paper builder's form and back, so a published test can be edited.

const LETTERS = ["A", "B", "C", "D"];
const HINDI_OPTIONS = ["optionAHi", "optionBHi", "optionCHi", "optionDHi"];
const stripLetter = (option) => String(option ?? "").replace(/^\s*[A-D]\)\s*/, "");
const sectionId = (name) => `sec_${name.replace(/\s+/g, "_").toLowerCase()}`;

/** A question as the exam stores it, from the builder's form. */
export function toPaperQuestion(q) {
    const hindi = HINDI_OPTIONS.map((field) => q[field] || "");
    return {
        sectionId: sectionId(q.section),
        sectionName: q.section,
        question: q.text,
        questionHi: (q.textHi || "").trim() || undefined,
        options: LETTERS.map((letter) => `${letter}) ${q[`option${letter}`]}`),
        optionsHi: hindi.every((o) => o.trim()) ? hindi.map((o, i) => `${LETTERS[i]}) ${o}`) : undefined,
        correctAnswer: q.correct,
        marks: q.marks || 1,
        negativeMarks: q.negativeMarks ?? 0.25,
        imageUrl: q.imageUrl || undefined,
        explanation: q.explanation,
        explanationHi: (q.explanationHi || "").trim() || undefined,
    };
}

function toFormQuestion(q, index, test) {
    const options = Array.isArray(q.options) ? q.options : LETTERS.map((letter) => q[`option${letter}`]);
    const form = {
        uid: `q_saved_${test.id}_${index}`,
        section: q.sectionName || q.section || test.subject,
        text: q.question || q.text || "",
        correct: q.correctAnswer ?? q.correct ?? 0,
        marks: q.marks,
        negativeMarks: q.negativeMarks,
        explanation: q.explanation || "",
        textHi: q.questionHi || "",
        explanationHi: q.explanationHi || "",
        imageUrl: q.imageUrl || "",
    };
    LETTERS.forEach((letter, i) => {
        form[`option${letter}`] = stripLetter(options[i]);
        form[`option${letter}Hi`] = stripLetter(q.optionsHi?.[i]);
    });
    return form;
}

/** The value a date and time field shows. Older tests may carry a time zone; the field is India time. */
export function toTimeField(value) {
    if (!value) return "";
    if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) return String(value).slice(0, 16);
    const time = Date.parse(value);
    return Number.isNaN(time) ? "" : new Date(time + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

// The builder writes these itself, so they are written again when the numbers in them change
const OWN_INSTRUCTIONS = "Read all questions carefully before answering.";
const OWN_SUMMARY = /^\d+-question .+ exam paper\. \d+-minute timed test\.$/;

/** Everything the builder needs to open a saved test. `sources` remembers each question as it was saved. */
export function openForEdit(test) {
    const questions = (test.questions || []).map((q, i) => toFormQuestion(q, i, test));
    const instructions = test.instructions || [];
    return {
        questions,
        summary: OWN_SUMMARY.test(test.summary || "") ? "" : test.summary || "",
        passingPct: instructions.join(" ").match(/Passing marks:.*\((\d+)%\)/)?.[1] || "35",
        editing: {
            id: test.id,
            title: test.title,
            editedAt: test.editedAt || null,
            locked: Boolean(test.questionsLocked),
            keepInstructions: instructions.length > 0 && instructions[0] !== OWN_INSTRUCTIONS,
            sources: Object.fromEntries(questions.map((q, i) => [q.uid, { index: i, saved: JSON.stringify(toPaperQuestion(q)) }])),
        },
    };
}

/** The questions to send: an untouched one is only named, so the server keeps it exactly as it was. */
export function questionsToSend(questions, sources) {
    return questions.map((q) => {
        const source = sources[q.uid];
        const paper = toPaperQuestion(q);
        if (!source) return paper;
        if (JSON.stringify(paper) === source.saved) return { sourceIndex: source.index };
        // null tells the server that the teacher emptied this field
        const fields = Object.entries(paper).map(([key, value]) => [key, value === undefined ? null : value]);
        return { sourceIndex: source.index, ...Object.fromEntries(fields) };
    });
}
