// "Dr. Rajesh Kumar" -> "RK", "Ritika" -> "RI"
export function getInitials(name, fallback = "GP") {
  const words = (name || "").replace(/^(dr|prof|mr|mrs|ms)\.?\s+/i, "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return fallback;
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
}
