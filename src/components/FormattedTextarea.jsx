import { useLayoutEffect, useRef, useState } from "react";
import { Bold, Italic } from "lucide-react";
import FormattedText from "@/components/FormattedText";
import { plainText, toggleFormat } from "@/utils/questionFormat";

const STYLES = [
  { style: "bold", label: "Bold", key: "b", Icon: Bold },
  { style: "italic", label: "Italic", key: "i", Icon: Italic },
];

/** A question text box with Bold and Italic buttons, and a preview once something is formatted. */
export default function FormattedTextarea({ id, label, value, onChange, ...textareaProps }) {
  const boxRef = useRef(null);
  const selectionRef = useRef(null);
  const [needsText, setNeedsText] = useState(false);

  // The new value moves the cursor to the end, so the selection is put back
  useLayoutEffect(() => {
    if (!selectionRef.current) return;
    boxRef.current.focus();
    boxRef.current.setSelectionRange(...selectionRef.current);
    selectionRef.current = null;
  }, [value]);

  const apply = (style) => {
    const { selectionStart, selectionEnd } = boxRef.current;
    const next = toggleFormat(value, selectionStart, selectionEnd, style);
    setNeedsText(!next);
    if (!next) return;
    selectionRef.current = [next.start, next.end];
    onChange(next.text);
  };

  const handleKeyDown = (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    const match = STYLES.find((s) => s.key === e.key.toLowerCase());
    if (!match) return;
    e.preventDefault();
    apply(match.style);
  };

  return (
    <div>
      <div className="flex items-end justify-between gap-2 mb-1">
        <label htmlFor={id} className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{label}</label>
        <div className="flex gap-1">
          {STYLES.map(({ style, label: name, key, Icon }) => (
            <button
              key={style}
              type="button"
              aria-label={name}
              aria-controls={id}
              title={`${name} (Ctrl+${key.toUpperCase()})`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => apply(style)}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              <Icon size={14} />
            </button>
          ))}
        </div>
      </div>
      <textarea
        ref={boxRef}
        id={id}
        value={value}
        onChange={(e) => { setNeedsText(false); onChange(e.target.value); }}
        onKeyDown={handleKeyDown}
        {...textareaProps}
      />
      {needsText && <p role="status" className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">Select the words first, then press Bold or Italic.</p>}
      {plainText(value) !== value && (
        <div className="mt-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Students will see:</p>
          <p className="text-sm text-slate-900 dark:text-white break-words whitespace-pre-line"><FormattedText text={value} /></p>
        </div>
      )}
    </div>
  );
}
