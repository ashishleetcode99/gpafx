import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, FileText, Video } from "lucide-react";
import { fetchCourseMaterials } from "@/api/apiClient";

const ROW = "flex items-center gap-3 min-h-12 px-4 py-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-600 text-sm font-semibold text-white transition";

/** Notes, extra videos and tests of one course, for a student who has the course. */
export default function CourseMaterials({ courseId }) {
  const [material, setMaterial] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchCourseMaterials(courseId).then(
      (data) => { if (active) setMaterial(data); },
      (err) => { if (active) setError(err.message); },
    );
    return () => { active = false; };
  }, [courseId]);

  if (error) return <p role="alert" className="text-sm text-red-300">{error}</p>;
  if (!material) return <p role="status" className="text-sm text-slate-400">Loading study material...</p>;

  const groups = [
    { title: "Notes", icon: FileText, items: material.notes.map((n) => ({ id: n.id, title: n.title, url: n.fileUrl })) },
    { title: "Videos", icon: Video, items: material.videos.map((v) => ({ id: v.id, title: v.title, url: v.youtubeUrl })) },
    { title: "Tests", icon: Award, items: material.tests.map((t) => ({ id: t.id, title: t.title, url: `/mock-tests/${t.id}/take` })) },
  ].filter((group) => group.items.length);

  if (!groups.length) return <p className="text-sm text-slate-400">No notes or tests have been added to this course yet.</p>;

  return (
    <div className="space-y-5">
      {groups.map(({ title, icon: Icon, items }) => (
        <section key={title} aria-label={title}>
          <h3 className="text-sm font-bold text-slate-300 mb-2">{title}</h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={item.url} target={title === "Tests" ? undefined : "_blank"} className={ROW}>
                  <Icon size={16} className="shrink-0 text-red-400" /> <span className="min-w-0 break-words">{item.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
