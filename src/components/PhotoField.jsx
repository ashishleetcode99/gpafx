import { useId, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { compressImageFile } from "@/utils/images";
import { ERROR_TEXT, LABEL, SECONDARY_BUTTON } from "@/utils/formStyles";

/** Picks a course photo. `value` is an image address or data URL, or "" for none. */
export default function PhotoField({ value, onChange }) {
  const id = useId();
  const [error, setError] = useState("");

  const pick = async (e) => {
    const [file] = e.target.files;
    // Lets the same file be chosen again
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      onChange(await compressImageFile(file, 960));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <p id={`${id}-label`} className={LABEL}>Course photo (a wide one looks best)</p>
      <div className="flex flex-wrap items-center gap-4">
        {value && <img src={value} alt="Chosen course photo" className="w-40 aspect-[16/9] rounded-xl object-contain bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />}
        <div className="flex flex-wrap gap-2">
          <label className={`${SECONDARY_BUTTON} cursor-pointer focus-within:ring-2 focus-within:ring-red-500`}>
            <ImagePlus size={14} /> {value ? "Change photo" : "Choose photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" aria-labelledby={`${id}-label`} onChange={pick} className="sr-only" />
          </label>
          {value && <button type="button" onClick={() => onChange("")} className={SECONDARY_BUTTON}><Trash2 size={14} /> Remove</button>}
        </div>
      </div>
      {error && <p role="alert" className={`mt-2 ${ERROR_TEXT}`}>{error}</p>}
    </div>
  );
}
