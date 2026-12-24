const NAME = "Gyan Prapti Academy";

// The academy name in the exact navy and dark red of the login page heading, on every background
// and in dark mode too. The owner asked for these two colours only: no lighter shades, no strip behind.
// short shows GPA instead of the full name.
export default function BrandName({ short = false, className }) {
  return (
    <span className={className}>
      <span className="text-[#072167]">{short ? "G" : "Gyan"}</span>
      {short ? "" : " "}
      <span className="text-[#991b1b]">{short ? "PA" : "Prapti Academy"}</span>
    </span>
  );
}

// Same colours for the name inside text that comes from data, such as a course description.
export function BrandText({ text }) {
  if (typeof text !== "string") return text ?? null;
  return text
    .split(NAME)
    .flatMap((part, i) => (i === 0 ? [part] : [<BrandName key={i} />, part]));
}
