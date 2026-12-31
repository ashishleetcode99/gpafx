const signed = ({ marks, negativeMarks }) => `+${marks} / ${negativeMarks ? `-${negativeMarks}` : "0"}`;

/** The marking the server scores this test with, such as "+2.5 / -0.83". Empty when the server sent none. */
export function markingLabel(test) {
    const marking = test?.marking || [];
    if (!marking.length) return "";
    return marking.length === 1 ? signed(marking[0]) : "Varies by question";
}
