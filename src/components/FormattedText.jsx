import { formatRuns } from "@/utils/questionFormat";

// Shows question text with its bold and italic parts. Every piece is rendered as text, never as HTML.
export default function FormattedText({ text }) {
  const runs = formatRuns(text);
  if (!runs.some((run) => run.bold || run.italic)) return text ?? null;
  const pieces = runs.map((run, i) => {
    let piece = run.text;
    if (run.italic) piece = <em>{piece}</em>;
    if (run.bold) piece = <strong className="font-bold">{piece}</strong>;
    return <span key={i}>{piece}</span>;
  });
  // Many question headings are bold already, so the rest goes to normal weight to let the bold part stand out
  return runs.some((run) => run.bold) ? <span className="font-normal">{pieces}</span> : <>{pieces}</>;
}
