import React, { useState, useEffect, useRef } from "react";
import { useApp } from "../context/AppContext";
import {
  X,
  Check,
  Sparkles,
  ShieldCheck,
  CreditCard,
  Layers,
  Bookmark,
  Palette,
  Flame,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { initSquareCard, isSquareConfigured, SQUARE_ENV, SQUARE_LOAD_ERROR } from "../utils/square";
import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";
import { RefreshCw } from "lucide-react";

export const UpgradeModal: React.FC = () => {
  const {
    showUpgradeModal,
    setShowUpgradeModal,
    purchasePro,
    userSubscription,
    cancelSubscription,
    refreshSubscription,
    user,
  } = useApp();

  const [billingPlan, setBillingPlan] = useState<"monthly" | "annual" | "lifetime">("annual");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formError, setFormError] = useState("");
  // Promo code: what the visitor typed, and the server's answer for the chosen plan.
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<null | { code: string; plan: string; priceCents: number; fullCents: number; duration: "first" | "forever"; comp?: { kind: "lifetime" | "until"; until: number | null } }>(null);
  const [promoError, setPromoError] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);

  const applyPromo = async (plan = billingPlan, code = promoInput) => {
    if (!code.trim() || !functions) return;
    setPromoBusy(true);
    setPromoError("");
    try {
      const res: any = await httpsCallable(functions, "validatePromo")({ code, plan });
      setPromo({ ...res.data, plan });
    } catch (err: any) {
      setPromo(null);
      setPromoError(/^(internal|unavailable)$/i.test(String(err?.message || "")) ? "Couldn't check that code just now. Please try again." : err?.message || "That promo code isn't valid.");
    } finally {
      setPromoBusy(false);
    }
  };
  // A complimentary code is redeemed here, with no card and no payment.
  const redeemComp = async () => {
    if (!promo?.comp || !functions) return;
    setIsSubmitting(true);
    setFormError("");
    try {
      await httpsCallable(functions, "redeemCompCode")({ code: promo.code });
      await refreshSubscription();
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setShowUpgradeModal(false);
        setPromo(null);
        setPromoInput("");
      }, 2200);
    } catch (err: any) {
      const raw = String(err?.message || "");
      setFormError(/^(internal|unavailable|deadline-exceeded)$/i.test(raw.trim()) ? "We couldn't apply that code just now. Please try again." : raw || "That code could not be applied.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // A code is priced per plan, so re-check it whenever the plan changes.
  const choosePlan = (plan: "monthly" | "annual" | "lifetime") => {
    setBillingPlan(plan);
    if (promo && !promo.comp) {
      setPromo(null);
      applyPromo(plan, promo.code);
    }
  };
  const [cardReady, setCardReady] = useState(false);
  // Set when Square's card form could not be loaded; cleared by "Try again".
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadTry, setLoadTry] = useState(1);

  // Live Square Card payment-method instance (PCI-compliant hosted iframe).
  const cardRef = useRef<any>(null);
  const CARD_CONTAINER_ID = "square-card-container";

  // Initialise the Square card form when the modal opens.
  useEffect(() => {
    if (!showUpgradeModal || !isSquareConfigured) return;
    let cancelled = false;
    setLoadError("");

    (async () => {
      // Square's form is several separate downloads from its CDN; on a flaky
      // connection any one of them can fail and Square then reports that it
      // "was unable to be initialized in time". Starting again usually works,
      // so try a few times before asking the customer to do anything.
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (cancelled) return;
        setLoadTry(attempt);
        try {
          const card = await initSquareCard(CARD_CONTAINER_ID);
          if (cancelled) {
            card.destroy();
            return;
          }
          cardRef.current = card;
          setCardReady(true);
          return;
        } catch {
          document.getElementById(CARD_CONTAINER_ID)?.replaceChildren();
        }
      }
      if (!cancelled) setLoadError(SQUARE_LOAD_ERROR);
    })();

    return () => {
      cancelled = true;
      setCardReady(false);
      if (cardRef.current) {
        try {
          cardRef.current.destroy();
        } catch {
          /* ignore */
        }
        cardRef.current = null;
      }
    };
  }, [showUpgradeModal, loadAttempt]);

  if (!showUpgradeModal) return null;

  let priceText = "$25";
  let intervalText = "year (billed as $25/yr)";
  if (billingPlan === "monthly") {
    priceText = "$5";
    intervalText = "month (billed as $5/mo)";
  } else if (billingPlan === "lifetime") {
    priceText = "$50";
    intervalText = "lifetime (one-time charge)";
  }
  // With a valid code for this plan, the amount charged today changes.
  const compOn = promo?.comp ? promo : null;
  const promoOn = promo && !promo.comp && promo.plan === billingPlan ? promo : null;
  const fmt = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
  const fullPriceText = priceText;
  if (promoOn) priceText = fmt(promoOn.priceCents);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!user) {
      setFormError("Please sign in before subscribing.");
      return;
    }
    if (!isSquareConfigured || !cardRef.current) {
      setFormError("Secure payment form is not ready yet. Please wait a moment.");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Tokenize the card entirely inside Square's iframe.
      const result = await cardRef.current.tokenize();
      if (result.status !== "OK" || !result.token) {
        const detail =
          result.errors?.map((er: any) => er.message).join(" ") ||
          "Please check your card details.";
        throw new Error(detail);
      }

      // 2. Hand the single-use token to the backend, which performs the
      //    actual charge / subscription and grants the tier server-side.
      await purchasePro(billingPlan, result.token, undefined, promoOn?.code);

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setShowUpgradeModal(false);
      }, 2200);
    } catch (err: any) {
      // A bare "internal" / "unavailable" comes from the platform when the
      // checkout service itself could not be reached, before any charge is
      // attempted. Show something a customer can act on.
      const raw = String(err?.message || "");
      const serviceDown = /^(internal|unavailable|deadline-exceeded)$/i.test(raw.trim()) || err?.code === "functions/unavailable";
      setFormError(
        serviceDown
          ? "Checkout is temporarily unavailable on our side. Your card was not charged. Please try again in a little while."
          : raw || "Payment failed. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Dark overlay backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={() => !isSubmitting && setShowUpgradeModal(false)}
      />

      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 15 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 15 }}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col md:flex-row relative z-10"
        id="upgrade-pro-dialog"
      >
        {/* Close button */}
        <button
          onClick={() => setShowUpgradeModal(false)}
          disabled={isSubmitting}
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all cursor-pointer z-20"
          title="Close Modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left: premium feature value */}
        <div className="w-full md:w-1/2 p-5 pr-12 md:p-8 bg-slate-950 text-white flex flex-col justify-between relative overflow-hidden shrink-0">
          <div className="absolute top-0 left-0 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl -translate-y-1/2 -translate-x-1/2" />
          <div className="absolute bottom-0 right-0 w-64 h-64 bg-[#7F345F]/20 rounded-full blur-3xl translate-y-1/2 translate-x-1/2" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-[10px] uppercase font-mono tracking-widest text-[#d1c69e] mb-3 md:mb-6">
              <Sparkles className="w-3 h-3 text-[#d1c69e]" />
              <span>palette Pro</span>
            </div>

            <h3 className="text-xl md:text-3xl font-display font-black tracking-tight mb-2 leading-tight md:leading-none">
              The Perfect Palette, <br />
              Backed by (Color) Science
            </h3>
            <p className="text-xs text-slate-400 font-sans md:mb-8">
              Pro lets you choose any harmony rule, build up to 10 swatches, all preview layouts and exports, and unlimited saved palettes.
            </p>

            <div className="hidden md:block space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-5 h-5 rounded bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-3.5 h-3.5 text-sky-400" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-200">Up to 10 Color Swatches</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Go beyond the free plan's 4 swatches and build palettes of up to 10 colors.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-5 h-5 rounded bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Palette className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-200">Choose Your Harmony Rule</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Choose Analogous, Complementary, Triadic, Tetradic or Split-complementary yourself and every spin follows it. On the free plan, palette chooses for you.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-5 h-5 rounded bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-200">Your Palette Library</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Save as many palettes as you like and reload them any time. Saving is a Pro feature.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-5 h-5 rounded bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Flame className="w-3.5 h-3.5 text-rose-400" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-200">Unlimited Design Workbench Generation</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Instant spacebar-powered randomized rolls and continuous lock-to-fit mutations.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-8 border-t border-white/10 mt-6 hidden md:flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Secured by Square</span>
            <span>{SQUARE_ENV === "production" ? "Live payments" : "Sandbox mode"}</span>
          </div>
        </div>

        {/* Right: checkout */}
        <div className="w-full md:w-1/2 p-5 md:p-8 bg-slate-50 flex flex-col justify-between overflow-y-auto flex-1 min-h-0 md:max-h-full">
          <AnimatePresence mode="wait">
            {success ? (
              <motion.div
                key="success-prompt"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex-1 flex flex-col items-center justify-center text-center py-12"
              >
                <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center mb-4 shadow-lg shadow-emerald-500/20 animate-bounce">
                  <Check className="w-8 h-8 stroke-[3]" />
                </div>
                <h4 className="text-lg font-display font-black text-slate-800 lowercase">payment authorized!</h4>
                <p className="text-xs text-slate-500 mt-2 max-w-xs">
                  Your premium access tier has been updated. You now have up to 10 swatches, every harmony rule, all layouts and exports, and your palette library.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="payment-flows"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 flex flex-col justify-between"
              >
                <div>
                  <h4 className={`text-sm font-sans font-extrabold tracking-tight uppercase text-slate-400 mb-4 text-left ${compOn ? "hidden" : ""}`}>
                    Select Your Premium Duration:
                  </h4>

                  {/* Plan selector */}
                  <div className={`grid grid-cols-3 gap-2 p-1 bg-slate-200/60 rounded-lg mb-6 ${compOn ? "hidden" : ""}`}>
                    <button
                      type="button"
                      onClick={() => choosePlan("monthly")}
                      className={`py-2 px-1 text-xs font-sans font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer flex flex-col items-center justify-center ${billingPlan === "monthly" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                    >
                      <span>Monthly</span>
                      <span className="text-[8px] opacity-70 font-mono mt-0.5 leading-none">$5/mo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => choosePlan("annual")}
                      className={`py-2 px-1 text-xs font-sans font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer flex flex-col items-center justify-center ${billingPlan === "annual" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                    >
                      <span>Annual</span>
                      <span className="text-[8px] text-emerald-600 font-mono font-bold mt-0.5 leading-none">save 58%</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => choosePlan("lifetime")}
                      className={`py-2 px-1 text-xs font-sans font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer flex flex-col items-center justify-center ${billingPlan === "lifetime" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                    >
                      <span>Lifetime</span>
                      <span className="text-[8px] text-purple-600 font-mono font-bold mt-0.5 leading-none">Best Value</span>
                    </button>
                  </div>

                  {/* Price summary */}
                  <div className={`bg-white border border-slate-200 rounded-xl p-4 shadow-2xs mb-6 text-left ${compOn ? "hidden" : ""}`}>
                    <p className="text-[10px] text-slate-400 uppercase font-sans font-bold tracking-wider">
                      {billingPlan === "lifetime" ? "One-time price" : "Recurring price"}
                    </p>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span className="text-3xl font-display font-black text-slate-800">{priceText}</span>
                      {promoOn ? (
                        <span className="text-xs text-slate-500 font-sans">
                          <s>{fullPriceText}</s>{" "}
                          {billingPlan === "lifetime"
                            ? "one-time charge"
                            : promoOn.duration === "first"
                              ? `today, then ${fullPriceText} per ${billingPlan === "monthly" ? "month" : "year"}`
                              : `per ${billingPlan === "monthly" ? "month" : "year"}, every renewal`}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500 font-sans">/ {intervalText}</span>
                      )}
                    </div>
                    {billingPlan !== "lifetime" && (
                      <p className="text-[10px] text-slate-400 mt-1.5 font-sans">
                        Auto-renews until cancelled. Cancel anytime from your account menu.
                      </p>
                    )}
                  </div>

                  {/* Complimentary code: no card, no payment */}
                  {compOn && (
                    <div className="mb-5 text-left rounded-xl border border-amber-300 bg-amber-50 p-4">
                      <p className="text-sm font-bold text-slate-900">Code {compOn.code}: complimentary Pro</p>
                      <p className="text-xs text-slate-700 mt-1">
                        {compOn.comp!.kind === "lifetime"
                          ? "This code gives your account lifetime Pro."
                          : `This code gives your account Pro until ${new Date(compOn.comp!.until || 0).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}.`}{" "}
                        No card needed and nothing will be charged.
                      </p>
                      {formError && <p className="text-xs text-rose-600 mt-2">{formError}</p>}
                      <div className="flex flex-wrap items-center gap-3 mt-3">
                        <button type="button" onClick={redeemComp} disabled={isSubmitting} className="h-10 px-4 rounded-md text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer hover:brightness-110 disabled:opacity-60" style={{ backgroundColor: "#7F345F" }}>
                          {isSubmitting ? "Activating…" : "Activate Pro"}
                        </button>
                        <button type="button" onClick={() => { setPromo(null); setPromoInput(""); setFormError(""); }} className="text-xs underline text-slate-500 cursor-pointer">
                          Use a different code
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Promo code */}
                  <div className={`mb-5 text-left -mt-3 ${compOn ? "hidden" : ""}`}>
                    {promoOn ? (
                      <p className="text-xs text-emerald-700 font-sans font-semibold">
                        Code {promoOn.code} applied.{" "}
                        <button type="button" onClick={() => { setPromo(null); setPromoInput(""); }} className="underline font-normal text-slate-500 cursor-pointer">Remove</button>
                      </p>
                    ) : promoOpen ? (
                      <div>
                        <div className="flex gap-2">
                          <input
                            value={promoInput}
                            onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyPromo(); } }}
                            placeholder="Promo code"
                            aria-label="Promo code"
                            className="flex-1 min-w-0 h-9 px-3 rounded-md bg-white border border-slate-300 text-sm font-mono uppercase text-slate-800 focus:outline-hidden focus:border-slate-900"
                          />
                          <button type="button" onClick={() => applyPromo()} disabled={promoBusy || !promoInput.trim()} className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs font-bold uppercase tracking-wider text-slate-700 cursor-pointer hover:bg-slate-100 disabled:opacity-50">
                            {promoBusy ? "Checking" : "Apply"}
                          </button>
                        </div>
                        {promoError && <p className="text-xs text-rose-600 mt-1.5">{promoError}</p>}
                      </div>
                    ) : (
                      <button type="button" onClick={() => setPromoOpen(true)} className="text-xs text-slate-500 underline cursor-pointer hover:text-slate-700">
                        Have a promo code?
                      </button>
                    )}
                  </div>

                  {/* Checkout */}
                  <form onSubmit={handleCheckout} className={`space-y-4 text-left ${compOn ? "hidden" : ""}`}>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-2">
                      <h5 className="text-[10px] uppercase tracking-wider font-mono font-bold text-slate-500 flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-[#3e8e41]" />
                        Square Secure Payment
                      </h5>
                      <span className="text-[8px] uppercase tracking-widest font-black text-[#7F345F] bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100 font-mono">
                        Square Gateway
                      </span>
                    </div>

                    {!user && (
                      <p className="text-xs text-amber-700 font-sans font-medium bg-amber-50 border-l-4 border-amber-400 p-2.5 rounded flex items-center gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Please sign in first — your subscription is tied to your account.
                      </p>
                    )}

                    {!isSquareConfigured && (
                      <p className="text-xs text-rose-600 font-sans font-medium bg-rose-50 border-l-4 border-rose-500 p-2.5 rounded">
                        Payment system is not configured yet. (Missing Square keys.)
                      </p>
                    )}

                    {loadError && (
                      <div className="text-xs text-rose-600 font-sans font-medium bg-rose-50 border-l-4 border-rose-500 p-2.5 rounded space-y-2">
                        <p>{loadError}</p>
                        <button
                          type="button"
                          onClick={() => setLoadAttempt((n) => n + 1)}
                          className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded bg-white border border-rose-300 text-rose-700 font-bold uppercase tracking-wider text-[10px] cursor-pointer hover:bg-rose-100"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Try again
                        </button>
                      </div>
                    )}

                    {formError && (
                      <p className="text-xs text-rose-500 font-sans font-medium bg-rose-50 border-l-4 border-rose-500 p-2.5 rounded">
                        {formError}
                      </p>
                    )}

                    {/* Square hosted card iframe mounts here */}
                    <div>
                      <label className="block text-[10px] font-sans font-bold text-slate-500 uppercase tracking-wide mb-1 flex justify-between">
                        <span>Card Details</span>
                        <span className="text-[8px] text-slate-400 font-mono normal-case">hosted securely by Square</span>
                      </label>
                      <div
                        id={CARD_CONTAINER_ID}
                        className="bg-white border border-slate-200 rounded p-2 min-h-[44px]"
                      />
                      {!cardReady && isSquareConfigured && !formError && !loadError && (
                        <p className="text-[10px] text-slate-400 mt-1 font-mono">
                          Loading secure card form…{loadTry > 1 ? ` (attempt ${loadTry} of 3)` : ""}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting || !user || !isSquareConfigured || !cardReady}
                      className="w-full mt-4 py-3 cursor-pointer text-xs font-sans font-black uppercase tracking-wider text-white rounded-lg flex items-center justify-center gap-2 transition-all active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{ backgroundColor: "#7F345F" }}
                    >
                      {isSubmitting ? (
                        <div className="flex items-center gap-2">
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Processing payment…</span>
                        </div>
                      ) : (
                        <>
                          <span>
                            {billingPlan === "lifetime" ? "Pay" : "Subscribe"} {priceText} via Square
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </form>
                </div>

                <div className="text-center mt-6 text-[10px] text-slate-400">
                  By upgrading you agree to our{" "}
                  <a href="/terms" target="_blank" rel="noopener" className="underline hover:text-slate-600">Terms</a> and{" "}
                  <a href="/refunds" target="_blank" rel="noopener" className="underline hover:text-slate-600">Refund policy</a>. Payments are non-refundable. {userSubscription.tier !== "free" && userSubscription.tier !== "pro-lifetime" && (
                    <>
                      Want to cancel your subscription?{" "}
                      <button
                        onClick={() => {
                          cancelSubscription();
                          setShowUpgradeModal(false);
                        }}
                        className="underline text-[#7F345F] hover:text-[#5F2445] font-bold inline cursor-pointer"
                      >
                        Cancel here
                      </button>
                      .
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};
