import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { Megaphone, X } from "lucide-react";

/** Read the current announcement. Empty string means there is none. */
export async function fetchBannerText(): Promise<string> {
  if (!db) return "";
  try {
    const snap = await getDoc(doc(db, "public", "banner"));
    return String(snap.get("text") ?? "").trim();
  } catch {
    return ""; // offline or blocked: the page simply has no banner
  }
}

/**
 * The announcement bar at the top of the home page. An admin sets its text
 * in /admin; with no text, nothing is rendered. A visitor can dismiss it,
 * and it stays dismissed for that visit until the text changes.
 */
export const SiteBanner: React.FC = () => {
  const [text, setText] = useState("");
  const [dismissed, setDismissed] = useState("");

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem("palette_banner_dismissed") || "");
    } catch {
      /* storage unavailable */
    }
    fetchBannerText().then(setText);
  }, []);

  if (!text || dismissed === text) return null;

  const dismiss = () => {
    setDismissed(text);
    try {
      sessionStorage.setItem("palette_banner_dismissed", text);
    } catch {
      /* storage unavailable */
    }
  };

  return (
    <div role="status" className="w-full text-white text-sm font-sans font-semibold select-text" style={{ backgroundColor: "#7F345F" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-2.5 flex items-start sm:items-center gap-3">
        <Megaphone className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" style={{ color: "#d1c69e" }} />
        <p className="flex-1 text-center leading-snug break-words">{text}</p>
        <button onClick={dismiss} title="Dismiss" aria-label="Dismiss announcement" className="p-1 -m-1 rounded hover:bg-white/15 cursor-pointer shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
