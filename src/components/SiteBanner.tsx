import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { Megaphone, X } from "lucide-react";
import { getContrastRatio } from "../utils/colorUtils";

/** Used when no color has been chosen. */
export const BANNER_DEFAULT_COLOR = "#E11D2A";

export interface Banner {
  text: string;
  /** Optional link: a page on this site ("/refunds") or a full web address. */
  linkUrl: string;
  linkLabel: string;
  /** Background color of the bar, as a six-digit hex. */
  color: string;
}

const NONE: Banner = { text: "", linkUrl: "", linkLabel: "", color: BANNER_DEFAULT_COLOR };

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
      color: /^#[0-9a-f]{6}$/i.test(String(snap.get("color") ?? "")) ? String(snap.get("color")) : BANNER_DEFAULT_COLOR,
    };
  } catch {
    return NONE; // offline or blocked: the page simply has no banner
  }
}

/** The bar itself, shared by the home page and the admin preview. */
export const BannerBar: React.FC<{ banner: Banner; onDismiss?: () => void; rounded?: boolean }> = ({ banner, onDismiss, rounded }) => {
  const external = /^https?:/i.test(banner.linkUrl);
  // White text unless the chosen color is too light for it to be readable.
  const ink = getContrastRatio(banner.color, "#FFFFFF") >= getContrastRatio(banner.color, "#1A1A1A") ? "#FFFFFF" : "#1A1A1A";
  return (
    <div role="status" className={`w-full text-sm font-sans font-semibold select-text ${rounded ? "rounded-md" : ""}`} style={{ backgroundColor: banner.color, color: ink }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-2.5 flex items-start sm:items-center gap-3">
        <Megaphone className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 opacity-90" />
        <p className="flex-1 text-center leading-snug break-words">
          {banner.text}
          {banner.linkUrl && (
            <a
              href={banner.linkUrl}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="ml-2 underline underline-offset-2 font-extrabold whitespace-nowrap hover:opacity-80"
              style={{ color: ink }}
            >
              {banner.linkLabel}
            </a>
          )}
        </p>
        {onDismiss && (
          <button onClick={onDismiss} title="Dismiss" aria-label="Dismiss announcement" className="p-1 -m-1 rounded hover:opacity-70 cursor-pointer shrink-0">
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
  const key = `${banner.text}|${banner.linkUrl}|${banner.color}`;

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
