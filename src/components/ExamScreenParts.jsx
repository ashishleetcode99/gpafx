import { useEffect, useRef, useState } from "react";
import { User, X } from "lucide-react";

export const EXAM_STATUSES = [
  { id: "answered", label: "Answered", help: "You have answered the question." },
  { id: "not_answered", label: "Not Answered", help: "You have opened the question but not answered it." },
  { id: "not_visited", label: "Not Visited", help: "You have not opened the question yet." },
  { id: "marked", label: "Marked for Review", help: "You have not answered the question, but have marked it for review." },
  {
    id: "answered_marked",
    label: "Answered & Marked for Review (will be considered for evaluation)",
    help: "The question is answered and marked for review. It will be considered for evaluation.",
  },
];

/** How many of these questions are in each status. */
export function countStatuses(indices, questionStatus) {
  const counts = Object.fromEntries(EXAM_STATUSES.map(({ id }) => [id, 0]));
  indices.forEach((idx) => {
    counts[questionStatus[idx] || "not_visited"] += 1;
  });
  return counts;
}

export function StatusShape({ status, small = false, children }) {
  return <span className={`cbt-status cbt-status-${status} ${small ? "cbt-status-sm" : ""}`}>{children}</span>;
}

export function StatusLegend({ counts }) {
  return (
    <ul className="grid grid-cols-2 gap-x-2 gap-y-2.5 text-xs leading-tight">
      {EXAM_STATUSES.map(({ id, label }) => (
        <li key={id} className={`flex items-center gap-2 ${id === "answered_marked" ? "col-span-2" : ""}`}>
          <StatusShape status={id} small>{counts[id]}</StatusShape>
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}

export function CandidatePhoto({ user }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const src = user?.profileImage || user?.avatar;
  if (!src || src === failedSrc) return <User size={56} strokeWidth={1.25} className="text-[#5a7184]" aria-hidden="true" />;
  return <img src={src} alt="" onError={() => setFailedSrc(src)} className="h-full w-full object-cover" />;
}

/** The student's own live picture, over whatever is behind it. */
export function CameraPicture({ stream }) {
  const videoRef = useRef(null);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);
  return <video ref={videoRef} autoPlay playsInline muted aria-label="Your camera" className={`absolute inset-0 h-full w-full -scale-x-100 object-cover ${stream ? "" : "hidden"}`} />;
}

/** Shown before the exam and again from the Instructions button during it. */
export function GeneralInstructions({ duration }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <h3 className="font-bold underline">General Instructions:</h3>
      <ol className="list-decimal space-y-3 pl-5">
        <li>The total duration of the examination is <strong>{duration} minutes</strong>.</li>
        <li>
          The clock is set by the server. The countdown timer at the top right corner of the screen shows the time left.
          When it reaches zero, the examination is submitted by itself.
        </li>
        <li>
          The Question Palette shows the status of each question with one of these symbols:
          <ul className="mt-3 space-y-2.5">
            {EXAM_STATUSES.map(({ id, help }, i) => (
              <li key={id} className="flex items-center gap-3">
                <span className="flex w-10 justify-center"><StatusShape status={id}>{i + 1}</StatusShape></span>
                <span>{help}</span>
              </li>
            ))}
          </ul>
        </li>
        <li>A question that is only marked for review, without an answer, is not evaluated.</li>
      </ol>
      <h3 className="font-bold underline">Navigating to a Question:</h3>
      <ol start={5} className="list-decimal space-y-3 pl-5">
        <li>Click a question number in the Question Palette to go to that question directly.</li>
        <li>Click <strong>Save &amp; Next</strong> to save the answer and go to the next question.</li>
        <li>Click <strong>Mark for Review &amp; Next</strong> to save the answer, mark the question for review and go to the next question.</li>
      </ol>
      <h3 className="font-bold underline">Answering a Question:</h3>
      <ol start={8} className="list-decimal space-y-3 pl-5">
        <li>To choose an answer, click the button before the option. To change it, click another option.</li>
        <li>To remove your answer, click <strong>Clear Response</strong>.</li>
        <li>Answers are also saved by themselves while you work. If you see &quot;Not saved&quot;, keep the page open and check your internet.</li>
      </ol>
      <h3 className="font-bold underline">Navigating through Sections:</h3>
      <ol start={11} className="list-decimal space-y-3 pl-5">
        <li>Sections are shown on the top bar. Click a section name to open it. You can move between sections at any time.</li>
        <li>After the last question of a section, <strong>Save &amp; Next</strong> takes you to the next section.</li>
      </ol>
    </div>
  );
}

export function ExamWindow({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-full w-full max-w-4xl flex-col border border-[#363636] bg-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between bg-[#bfe4f3] py-1 pr-1 pl-4">
          <h2 className="text-base font-bold text-[#3c4a52]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
}

export function ExamAlert({ title, children }) {
  return (
    <div role="alertdialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md border border-[#363636] bg-white text-center text-sm leading-relaxed">
        <h2 className="bg-[#a31515] px-4 py-2 text-base font-bold text-white">{title}</h2>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
