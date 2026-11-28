import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { Megaphone, X } from "lucide-react";

export interface Banner {
  text: string;
  /** Optional link: a page on this site ("/refunds") or a full web address. */
  linkUrl: string;
  linkLabel: string;
}

const NONE: Banner = { text: "", linkUrl: "", linkLabel: "" };

/** Read the current announcement. Empty text means there is none. */
export async function fetchBanner(): Promise<Banner> {
  if (!db) return NONE;
  try {
    const snap = await getDoc(doc(db, "public", "banner"));
    const linkUrl = String(snap.get("linkUrl") ?? "").trim();
    return {
      text: String(snap.get("text") ?? "").trim(),
      // Only ever follow a site path or an http(s) address.
      linkUrl: /^(\/(?!\/)|https?:\/\/)/i.test(linkUrl) ? linkUrl : "",
      linkLabel: String(snap.get("linkLabel") ?? "").trim() || "Learn more",
    };
  } catch {
    return NONE; // offline or blocked: the page simply has no banner
  }
}

/** The bar itself, shared by the home page and the admin preview. */
export const BannerBar: React.FC<{ banner: Banner; onDismiss?: () => void; rounded?: boolean }> = ({ banner, onDismiss, rounded }) => {
  const external = /^https?:/i.test(banner.linkUrl);
  return (
    <div role="status" className={`w-full text-white text-sm font-sans font-semibold select-text ${rounded ? "rounded-md" : ""}`} style={{ backgroundColor: "#7F345F" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-2.5 flex items-start sm:items-center gap-3">
        <Megaphone className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" style={{ color: "#d1c69e" }} />
        <p className="flex-1 text-center leading-snug break-words">
          {banner.text}
          {banner.linkUrl && (
            <a
              href={banner.linkUrl}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="ml-2 underline underline-offset-2 font-bold whitespace-nowrap hover:opacity-85"
              style={{ color: "#f1e9c9" }}
            >
              {banner.linkLabel}
            </a>
          )}
        </p>
        {onDismiss && (
          <button onClick={onDismiss} title="Dismiss" aria-label="Dismiss announcement" className="p-1 -m-1 rounded hover:bg-white/15 cursor-pointer shrink-0">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * The announcement bar at the top of the home page. An admin sets it in
 * /admin; with no text, nothing is rendered. A visitor can dismiss it, and it
 * stays dismissed for that visit until the announcement changes.
 */
export const SiteBanner: React.FC = () => {
  const [banner, setBanner] = useState<Banner>(NONE);
  const [dismissed, setDismissed] = useState("");
  const key = `${banner.text}|${banner.linkUrl}`;

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem("palette_banner_dismissed") || "");
    } catch {
      /* storage unavailable */
    }
    fetchBanner().then(setBanner);
  }, []);

  if (!banner.text || dismissed === key) return null;

  const dismiss = () => {
    setDismissed(key);
    try {
      sessionStorage.setItem("palette_banner_dismissed", key);
    } catch {
      /* storage unavailable */
    }
  };

  return <BannerBar banner={banner} onDismiss={dismiss} />;
};
