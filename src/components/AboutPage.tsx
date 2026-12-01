import React, { useEffect } from "react";
import { useApp } from "../context/AppContext";
import { RefreshCw, Gauge, Eye, LayoutDashboard, Share, Check } from "lucide-react";

/** "What is palette?": a plain introduction for someone new to the site. */

const Section: React.FC<{ icon: React.ElementType; title: string; children: React.ReactNode }> = ({ icon: Icon, title, children }) => (
  <section className="flex gap-4">
    <span className="w-10 h-10 rounded-lg grid place-items-center shrink-0 text-white" style={{ backgroundColor: "#2589BD" }}>
      <Icon className="w-5 h-5" />
    </span>
    <div className="min-w-0">
      <h2 className="text-lg font-display font-bold text-slate-900 mb-1.5">{title}</h2>
      <div className="text-sm leading-relaxed text-slate-700 space-y-2.5">{children}</div>
    </div>
  </section>
);

const Tick: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <li className="flex items-start gap-2 text-sm text-slate-700">
    <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
    <span>{children}</span>
  </li>
);

export const AboutPage: React.FC = () => {
  const { userSubscription, setShowUpgradeModal } = useApp();
  const isPro = userSubscription.tier !== "free";

  useEffect(() => {
    const before = document.title;
    document.title = "What is palette? · palette by vixxiv";
    window.scrollTo(0, 0);
    return () => {
      document.title = before;
    };
  }, []);

  return (
    <article className="w-full max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14 select-text">
      <a href="/" className="text-xs font-bold uppercase tracking-wider text-[#2589BD] hover:underline">
        ← Back to palette
      </a>
      <h1 className="text-3xl sm:text-4xl font-display font-black tracking-tight text-slate-900 mt-4">What is palette?</h1>
      <p className="text-base sm:text-lg leading-relaxed text-slate-600 mt-3 mb-10">
        palette by vixxiv is a tool for building color palettes that work as a set: colors chosen so each one has a job, text stays readable, and you can see the result on real layouts before you commit to it.
      </p>

      <div className="space-y-9">
        <Section icon={RefreshCw} title="Spin, lock, repeat">
          <p>
            Press Spin and you get a palette. Lock the colors you like and spin again, and the rest are rebuilt around them. Type in your own brand colors, reorder the swatches, re-spin a single one, or undo. On a keyboard, the spacebar spins.
          </p>
          <p>
            You can tell palette what a color is for (primary, secondary, accent, light or dark), and it will build that swatch to suit. Or leave everything on General and let it decide.
          </p>
        </Section>

        <Section icon={Gauge} title="How the colors are chosen">
          <p>
            Most generators pick colors that look pleasant side by side. palette treats a palette as a working kit: something has to lead, something has to be the background, and something has to be readable as text.
          </p>
          <p>
            Each time you press Spin, palette doesn't make one palette. It quietly makes about 70, grades every one of them, and shows you one of the winners. The grade asks three questions: does every color have a clear job, can people read text in these colors, and do the colors belong together under the harmony rule in use.
          </p>
          <p>
            Colors you have locked always stay. If the rule in use can't make a good palette around them, palette tries a different approach before it shows you anything. The measuring is done the way human eyes judge light and dark, not the way a screen stores color. No AI is involved, so the same colors always get the same grade.
          </p>
        </Section>

        <Section icon={Eye} title="It shows its work">
          <p>
            <strong>Scorecard.</strong> A score out of 100, with plain notes on what is working and what to change, each tied to a measurement.
          </p>
          <p>
            <strong>Contrast checker.</strong> Every text and background pair in your palette, tested against the WCAG accessibility standard, so you know which combinations people can read.
          </p>
        </Section>

        <Section icon={LayoutDashboard} title="See it in action">
          <p>
            Your palette applied to realistic layouts: a website, a dashboard, an admin screen, a report, a mobile app and a brand kit, in light and dark themes. It updates as you spin, and it lists which color is doing which job. If a layout needs more colors than your palette has, it says which tints it added and why.
          </p>
        </Section>

        <Section icon={Share} title="Take it with you">
          <p>Export a palette as CSS variables, Tailwind settings or standard design tokens, with every color named by its role and paired with a readable text color.</p>
          <p>
            There is also an export for Claude. One part is a written brief you can paste into any Claude conversation. The other is a starter design system for Claude Design, which turns your palette into tints and shades, grays, status colors, a dark theme, type, spacing, and previews of buttons, forms, navigation and other components.
          </p>
        </Section>
      </div>

      <h2 className="text-xl font-display font-bold text-slate-900 mt-12 mb-4">Free and Pro</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-sm font-bold text-slate-900">Free</p>
          <p className="text-xs text-slate-500 mb-3">No account needed</p>
          <ul className="space-y-2">
            <Tick>The generator, with up to 4 swatches</Tick>
            <Tick>Palette's Choice, which picks a harmony rule for you on each spin</Tick>
            <Tick>The scorecard and the contrast checker</Tick>
            <Tick>The website preview</Tick>
            <Tick>CSS export</Tick>
          </ul>
        </div>
        <div className="bg-white border-2 rounded-xl p-5" style={{ borderColor: "#7F345F" }}>
          <p className="text-sm font-bold" style={{ color: "#7F345F" }}>Pro</p>
          <p className="text-xs text-slate-500 mb-3">$5 a month, $25 a year, or $50 once for lifetime</p>
          <ul className="space-y-2">
            <Tick>Everything in Free</Tick>
            <Tick>Up to 10 swatches</Tick>
            <Tick>Choose any harmony rule yourself, and keep it</Tick>
            <Tick>All six preview layouts</Tick>
            <Tick>Tailwind, design token and Claude exports</Tick>
            <Tick>A library to save your palettes</Tick>
          </ul>
        </div>
      </div>
      <p className="text-xs text-slate-500 mt-3">
        Subscriptions can be cancelled at any time and run to the end of the period paid for. Payments are not refundable; see <a href="/refunds" className="text-[#2589BD] underline">Refunds &amp; Cancellation</a>.
      </p>

      <h2 className="text-xl font-display font-bold text-slate-900 mt-12 mb-2">Why it is different</h2>
      <p className="text-sm leading-relaxed text-slate-700">
        Plenty of tools will hand you attractive colors and leave the hard part to you: which one is the button, which is the text, and will anyone be able to read it. palette answers those questions as it generates, then proves the answer on real layouts.
      </p>

      <div className="flex flex-wrap gap-3 mt-10">
        <a href="/" className="h-11 px-5 rounded-md text-white text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-2 hover:brightness-110" style={{ backgroundColor: "#059669" }}>
          <RefreshCw className="w-4 h-4" /> Start spinning
        </a>
        {!isPro && (
          <button onClick={() => setShowUpgradeModal(true)} className="h-11 px-5 rounded-md border bg-white text-xs font-extrabold uppercase tracking-wider cursor-pointer hover:bg-rose-50" style={{ color: "#7F345F", borderColor: "#7F345F" }}>
            See Pro plans
          </button>
        )}
      </div>
    </article>
  );
};
