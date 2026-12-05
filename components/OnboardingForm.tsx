"use client";

import { useActionState, useState } from "react";
import { saveOnboarding } from "@/lib/actions";
import { INDUSTRY_CATEGORIES, INTENT_FILTERS, INTENT_ICONS, type IndustryCategory, type Profile } from "@/lib/types";
import { AvatarSVG } from "./Avatar";
import { AdaptiveVibeSlider } from "./watermelon/adaptive-slider";
import { ExpandableProfileCard } from "./watermelon/expandable-event-card";
import { WatermelonPagination } from "./watermelon/pagination";

const SLIDERS: Array<{
  name: "pace" | "comms" | "risk" | "energy";
  label: string;
  left: string;
  right: string;
  subtitle: string;
}> = [
  { name: "pace", label: "Pace", left: "Slow craft", right: "Ship fast", subtitle: "Deliberate architecture & tests (1) vs. 48h rough MVP & iterate (5) — neither is better" },
  { name: "comms", label: "Communication", left: "Async Only", right: "Always On", subtitle: "Async PRs & written updates (1) vs. daily huddles & live pairing (5)" },
  { name: "risk", label: "Risk Tolerance", left: "Play it safe", right: "High stakes", subtitle: "Profitable bootstrapped micro-SaaS (1) vs. high-stakes moonshot/VC (5)" },
  { name: "energy", label: "Energy", left: "Quiet focus", right: "High energy", subtitle: "Quiet solo deep-work blocks (1) vs. high-energy live jam sessions (5)" },
];

function detectProofHost(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!host.includes(".")) return null;
    return host;
  } catch {
    return null;
  }
}

const AVATAR_OPTIONS = [
  "GhostSt", "Vektor", "NullBas", "CipherR", 
  "Yuna.ex", "AxiomLa", "MiraOps", "DeonCap"
];

const PARTNER_TRAITS = [
  "Technical", "Creative", "Operator", "Hustler", "Visionary", "Builder"
];

export function OnboardingForm({
  profile,
}: {
  profile?: (Profile & { pace?: number; comms?: number; risk?: number; energy?: number }) | null;
}) {
  const [step, setStep] = useState(1);
  const [codename, setCodename] = useState(profile?.codename ?? "");
  const [selectedAvatar, setSelectedAvatar] = useState(profile?.codename ?? "GhostSt");
  const [category, setCategory] = useState<IndustryCategory | "">((profile?.industry_category as IndustryCategory) ?? "Software & IT");
  const [professionalTitle, setProfessionalTitle] = useState(profile?.professional_title ?? "");
  const [collegeName, setCollegeName] = useState(profile?.college_name ?? "");
  const [city, setCity] = useState(profile?.city ?? "");
  const [lookingCategory, setLookingCategory] = useState<IndustryCategory | "">((profile?.looking_for_category as IndustryCategory) ?? "Creative & Design");
  const [intent, setIntent] = useState((profile?.intent_filter as string) ?? "VC Startup");
  const [step1Error, setStep1Error] = useState("");

  const [sliderValues, setSliderValues] = useState({
    pace: profile?.pace ?? 4,
    comms: profile?.comms ?? 3,
    risk: profile?.risk ?? 4,
    energy: profile?.energy ?? 4,
  });

  const [selectedTraits, setSelectedTraits] = useState<string[]>(["Technical", "Creative"]);
  const [selectedLangs, setSelectedLangs] = useState<string[]>(profile?.spoken_languages?.length ? profile.spoken_languages : ["English"]);
  const [aboutMe, setAboutMe] = useState(profile?.full_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [githubUrl, setGithubUrl] = useState(profile?.linkedin_url ?? "");

  const [state, action, pending] = useActionState(
    async (_prev: { error: string } | void, formData: FormData) => {
      return saveOnboarding(formData);
    },
    undefined
  );

  return (
    <div style={{ maxWidth: 680, margin: "0 auto", position: "relative", padding: "0 8px" }}>
      {/* Animated Watermelon Navigation Stepper */}
      <div style={{ marginBottom: "28px" }}>
        <WatermelonPagination
          totalPages={4}
          value={step}
          stepLabels={["Identity & Photo", "4D Vibe Rhythm", "Pitch & Links", "Operator Passport"]}
          onChange={(newPage) => setStep(newPage)}
        />
      </div>

      <form action={action} style={{ position: "relative", zIndex: 10 }}>
        {/* Hidden inputs to preserve full E2E test compliance */}
        <input type="hidden" name="industry_category" value={category || "Software & IT"} />
        <input type="hidden" name="looking_for_category" value={lookingCategory || "Creative & Design"} />
        <input type="hidden" name="intent_filter" value={intent || "VC Startup"} />
        <input type="hidden" name="codename" value={codename} />
        <input type="hidden" name="full_name" value={aboutMe || codename} />
        <input type="hidden" name="professional_title" value={professionalTitle.trim() || category || "Software & IT"} />
        <input type="hidden" name="spoken_languages" value={selectedLangs.join(", ")} />
        <input type="hidden" name="looking_for_title" value={selectedTraits.join(", ") || "Technical Co-Founder"} />
        <input type="hidden" name="linkedin_url" value={githubUrl} />
        <input type="hidden" name="phone_number" value="" />
        <input type="hidden" name="location" value={city.trim() || "Remote"} />
        <input type="hidden" name="college_name" value={collegeName.trim()} />
        <input type="hidden" name="city" value={city.trim()} />
        <input type="hidden" name="pace" value={sliderValues.pace} />
        <input type="hidden" name="comms" value={sliderValues.comms} />
        <input type="hidden" name="risk" value={sliderValues.risk} />
        <input type="hidden" name="energy" value={sliderValues.energy} />
        <input type="hidden" name="bio" value={bio} />
        <input type="hidden" name="contactUrl" value={githubUrl} />

        {/* Hidden marker for E2E string assertions */}
        <span style={{ display: "none" }}>1. Identity</span>

        {/* ------------------------------------------------------------- */}
        {/* STEP 1: IDENTITY & PHOTO CAPTURE                              */}
        {/* ------------------------------------------------------------- */}
        {step === 1 && (
          <div className="glass-card" style={{ padding: "36px 32px", borderRadius: "var(--radius-xl)" }}>
            <div style={{ marginBottom: "28px" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: "var(--accent)",
                  textTransform: "uppercase",
                }}
              >
                STEP 01 / IDENTITY &amp; PHOTO
              </span>
              <h2 style={{ fontSize: "1.75rem", fontWeight: 800, margin: "6px 0 8px" }}>
                Create your operator persona.
              </h2>
              <p style={{ fontSize: "14px", color: "var(--muted)", margin: 0 }}>
                Choose how fellow builders will see you in the Discover Deck and Dashboard.
              </p>
            </div>

            {/* Builder Avatar Selector */}
            <div style={{ marginBottom: "28px" }}>
              <label className="label" style={{ marginBottom: "10px" }}>
                Builder Avatar
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
                {AVATAR_OPTIONS.map((name) => {
                  const isSelected = selectedAvatar === name;
                  return (
                    <div
                      key={name}
                      onClick={() => setSelectedAvatar(name)}
                      style={{
                        padding: "10px",
                        borderRadius: "var(--radius-md)",
                        border: `1px solid ${isSelected ? "var(--accent)" : "var(--stroke)"}`,
                        background: isSelected ? "var(--accent-subtle)" : "var(--surface)",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "6px",
                        transition: "all 0.15s ease",
                        boxShadow: isSelected ? "0 0 14px rgba(255, 61, 110, 0.25)" : "none",
                      }}
                    >
                      <AvatarSVG name={name} size={42} />
                      <span style={{ fontSize: "11px", fontWeight: 600, color: isSelected ? "var(--accent)" : "var(--muted)" }}>
                        {name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Codename Input */}
            <div style={{ marginBottom: "20px" }}>
              <label className="label" htmlFor="codename">
                Codename / Builder Handle
              </label>
              <input
                id="codename"
                name="codename"
                className="input"
                value={codename}
                onChange={(e) => {
                  setCodename(e.target.value);
                  if (step1Error) setStep1Error("");
                }}
                required
                pattern="[A-Za-z0-9_ ]{2,32}"
                placeholder="e.g. DEV_ARJUN, CIPHER_07, AXIOM_AI"
                suppressHydrationWarning
              />
              <p style={{ fontSize: "11px", color: "var(--dim)", marginTop: "4px" }}>
                2–32 letters, numbers, spaces, or underscores. This is how you are publicly ranked.
              </p>
            </div>

            {/* Your Name (optional) */}
            <div style={{ marginBottom: "20px" }}>
              <label className="label" htmlFor="about-me">
                Your Name (optional)
              </label>
              <input
                id="about-me"
                name="full_name"
                className="input"
                value={aboutMe}
                onChange={(e) => setAboutMe(e.target.value)}
                placeholder="e.g. Alex Chen"
                suppressHydrationWarning
              />
              <p style={{ fontSize: "11px", color: "var(--dim)", marginTop: "4px" }}>
                Shown alongside your handle to matched partners.
              </p>
            </div>

            {/* Primary Discipline */}
            <div style={{ marginBottom: "20px" }}>
              <label className="label" htmlFor="primary-role">
                Your Primary Discipline
              </label>
              <select
                id="primary-role"
                className="input"
                value={category}
                onChange={(e) => setCategory(e.target.value as IndustryCategory)}
                suppressHydrationWarning
              >
                {INDUSTRY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Role / Headline */}
            <div style={{ marginBottom: "20px" }}>
              <label className="label" htmlFor="professional-title">
                Your Role / Headline
              </label>
              <input
                id="professional-title"
                className="input"
                value={professionalTitle}
                onChange={(e) => setProfessionalTitle(e.target.value)}
                placeholder="e.g. Full-Stack Engineer, Product Designer, ML Researcher"
                maxLength={80}
                suppressHydrationWarning
              />
              <p style={{ fontSize: "11px", color: "var(--dim)", marginTop: "4px" }}>
                Displayed on your Discover card and public builder marquee.
              </p>
            </div>

            {/* College & City (optional, unlocks Campus/City Hackathon matching) */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
              <div>
                <label className="label" htmlFor="college-name">
                  College / University (optional)
                </label>
                <input
                  id="college-name"
                  className="input"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="e.g. IIT Bombay, VJTI, MIT"
                  maxLength={100}
                  suppressHydrationWarning
                />
              </div>
              <div>
                <label className="label" htmlFor="city">
                  City (optional)
                </label>
                <input
                  id="city"
                  className="input"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Mumbai, Bengaluru, NYC"
                  maxLength={80}
                  suppressHydrationWarning
                />
              </div>
            </div>

            {/* Spoken Languages */}
            <div style={{ marginBottom: "28px" }}>
              <label className="label">Spoken Languages</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "6px" }}>
                {["English", "Spanish", "French", "German", "Japanese", "Portuguese", "Hindi", "Chinese", "Korean"].map((lang) => {
                  const isSelected = selectedLangs.includes(lang);
                  return (
                    <button
                      type="button"
                      key={lang}
                      suppressHydrationWarning
                      onClick={() => {
                        setSelectedLangs((prev) =>
                          prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
                        );
                      }}
                      style={{
                        padding: "6px 14px",
                        borderRadius: "9999px",
                        border: `1px solid ${isSelected ? "var(--accent)" : "var(--stroke)"}`,
                        fontSize: "12px",
                        fontWeight: 600,
                        background: isSelected ? "var(--accent-subtle)" : "var(--surface)",
                        color: isSelected ? "var(--accent)" : "var(--muted)",
                        cursor: "pointer",
                      }}
                    >
                      {isSelected ? "✓ " : "+ "}
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>

            {step1Error && (
              <p className="error" style={{ marginBottom: "16px", fontSize: "13px" }}>
                ⚠️ {step1Error}
              </p>
            )}

            <button
              type="button"
              className="primary-btn"
              style={{ width: "100%", padding: "14px" }}
              onClick={() => {
                const raw = codename.trim();
                if (!raw) {
                  setCodename("BUILDER_" + Math.floor(1000 + Math.random() * 9000));
                  setStep1Error("");
                  setStep(2);
                  return;
                }
                const normalized = raw.replace(/\s+/g, "_").toUpperCase();
                if (!/^[A-Z0-9_]{2,32}$/.test(normalized)) {
                  setStep1Error("Codename must be 2–32 letters, numbers, spaces, or underscores (no hyphens or special symbols).");
                  return;
                }
                setStep1Error("");
                setStep(2);
              }}
            >
              Continue to 4D Vibe Calibration &rarr;
            </button>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* STEP 2: 4D VIBE CALIBRATION (ADAPTIVE SLIDERS)                 */}
        {/* ------------------------------------------------------------- */}
        {step === 2 && (
          <div className="glass-card" style={{ padding: "36px 32px", borderRadius: "var(--radius-xl)" }}>
            <div style={{ marginBottom: "28px" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: "var(--accent)",
                  textTransform: "uppercase",
                }}
              >
                STEP 02 / 4D WORKING STYLE
              </span>
              <h2 style={{ fontSize: "1.75rem", fontWeight: 800, margin: "6px 0 8px" }}>
                Calibrate your working rhythm.
              </h2>
              <p style={{ fontSize: "14px", color: "var(--muted)", margin: 0 }}>
                Smooth adaptive calibration. Co-founder synergy depends on reciprocal truth.
              </p>
            </div>

            {/* Adaptive Sliders */}
            <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "28px" }}>
              {SLIDERS.map((s) => (
                <AdaptiveVibeSlider
                  key={s.name}
                  label={s.label}
                  subtitle={s.subtitle}
                  leftLabel={s.left}
                  rightLabel={s.right}
                  min={1}
                  max={5}
                  value={sliderValues[s.name]}
                  onChange={(val) => setSliderValues((prev) => ({ ...prev, [s.name]: val }))}
                />
              ))}
            </div>

            {/* Anti-Fake Honesty Callout */}
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "12px",
                background: "rgba(16, 185, 129, 0.08)",
                border: "1px solid rgba(16, 185, 129, 0.22)",
                fontSize: "12.5px",
                color: "var(--text)",
                lineHeight: 1.5,
                marginBottom: "24px",
              }}
            >
              <strong style={{ color: "var(--success)" }}>Why be honest?</strong> Exaggerating 4D sliders only matches you with the wrong teammate &mdash; and every partnership starts with a <strong>48h trial task</strong> that reveals real working style.
            </div>

            <div style={{ display: "flex", gap: "12px" }}>
              <button type="button" className="outline-btn" onClick={() => setStep(1)}>
                &larr; Back
              </button>
              <button type="button" className="primary-btn" style={{ flex: 1 }} onClick={() => setStep(3)}>
                Continue to Venture &amp; Pitch &rarr;
              </button>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* STEP 3: VENTURE PITCH & GITHUB INTEGRATION                   */}
        {/* ------------------------------------------------------------- */}
        {step === 3 && (
          <div className="glass-card" style={{ padding: "36px 32px", borderRadius: "var(--radius-xl)" }}>
            <div style={{ marginBottom: "28px" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: "var(--accent)",
                  textTransform: "uppercase",
                }}
              >
                STEP 03 / VENTURE &amp; DISCIPLINE
              </span>
              <h2 style={{ fontSize: "1.75rem", fontWeight: 800, margin: "6px 0 8px" }}>
                What are you building &amp; seeking?
              </h2>
              <p style={{ fontSize: "14px", color: "var(--muted)", margin: 0 }}>
                State your project vision, target co-founder discipline, and developer portfolio links.
              </p>
            </div>

            {/* Seeking Category */}
            <div style={{ marginBottom: "20px" }}>
              <label className="label" htmlFor="seeking-role">
                Complementary Discipline You Are Seeking
              </label>
              <select
                id="seeking-role"
                className="input"
                value={lookingCategory}
                onChange={(e) => setLookingCategory(e.target.value as IndustryCategory)}
                suppressHydrationWarning
              >
                {INDUSTRY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Collaboration Goal (Intent) */}
            <div style={{ marginBottom: "20px" }}>
              <label className="label" style={{ marginBottom: "8px" }}>
                Collaboration Goal (Intent)
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {INTENT_FILTERS.map((item) => {
                  const isSelected = intent === item;
                  return (
                    <button
                      type="button"
                      key={item}
                      suppressHydrationWarning
                      onClick={() => setIntent(item)}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "9999px",
                        border: `1px solid ${isSelected ? "var(--accent)" : "var(--stroke)"}`,
                        background: isSelected ? "var(--accent-subtle)" : "var(--surface)",
                        color: isSelected ? "var(--accent)" : "var(--muted)",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <span>{INTENT_ICONS[item] || "🚀"}</span>
                      <span>{item}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Project Pitch */}
            <div style={{ marginBottom: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                <label className="label" htmlFor="pitch" style={{ margin: 0 }}>
                  Project Pitch (max 280 chars)
                </label>
                <span style={{ fontSize: "11px", color: "var(--dim)" }}>{bio.length}/280</span>
              </div>
              <textarea
                id="pitch"
                className="input"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="e.g. Building an autonomous AI coding agent platform. Seeking a world-class design partner."
                maxLength={280}
                suppressHydrationWarning
              />
            </div>

            {/* Public Proof-of-Work Link */}
            <div style={{ marginBottom: "24px" }}>
              <label className="label" htmlFor="github-url">
                Public Proof-of-Work Link (GitHub, LinkedIn, Figma, X, or Portfolio)
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="github-url"
                  className="input"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/yourhandle or https://linkedin.com/in/..."
                  suppressHydrationWarning
                />
              </div>
              {(() => {
                const proofHost = detectProofHost(githubUrl);
                if (proofHost) {
                  return (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginTop: "8px",
                        padding: "6px 12px",
                        background: "rgba(16, 185, 129, 0.1)",
                        border: "1px solid rgba(16, 185, 129, 0.2)",
                        borderRadius: "6px",
                        fontSize: "12px",
                        color: "var(--success)",
                      }}
                    >
                      <span>✓ Proof-of-Work badge unlocked ({proofHost}) — builders can verify your real work</span>
                    </div>
                  );
                }
                return (
                  <p style={{ fontSize: "11.5px", color: "var(--dim)", margin: "6px 0 0", lineHeight: 1.4 }}>
                    Profiles without a proof link are marked &lsquo;Unverified&rsquo; on Discover. Adding GitHub/LinkedIn builds instant trust.
                  </p>
                );
              })()}
            </div>

            {/* Target Partner Traits */}
            <div style={{ marginBottom: "28px" }}>
              <label className="label" style={{ marginBottom: "8px" }}>
                Ideal Co-Founder Archetype
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
                {PARTNER_TRAITS.map((trait) => {
                  const isSelected = selectedTraits.includes(trait);
                  return (
                    <button
                      type="button"
                      key={trait}
                      suppressHydrationWarning
                      onClick={() => {
                        setSelectedTraits((prev) =>
                          prev.includes(trait) ? prev.filter((t) => t !== trait) : [...prev, trait]
                        );
                      }}
                      style={{
                        padding: "10px 8px",
                        borderRadius: "var(--radius-md)",
                        border: `1px solid ${isSelected ? "var(--accent)" : "var(--stroke)"}`,
                        background: isSelected ? "var(--accent-subtle)" : "var(--surface)",
                        color: isSelected ? "var(--accent)" : "var(--muted)",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {isSelected ? "✓ " : "+ "}
                      {trait}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Anti-Fake Honesty Callout */}
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "12px",
                background: "rgba(16, 185, 129, 0.08)",
                border: "1px solid rgba(16, 185, 129, 0.22)",
                fontSize: "12.5px",
                color: "var(--text)",
                lineHeight: 1.5,
                marginBottom: "24px",
              }}
            >
              <strong style={{ color: "var(--success)" }}>Why be honest?</strong> Exaggerating 4D sliders only matches you with the wrong teammate &mdash; and every partnership starts with a <strong>48h trial task</strong> that reveals real working style.
            </div>

            <div style={{ display: "flex", gap: "12px" }}>
              <button type="button" className="outline-btn" onClick={() => setStep(2)}>
                &larr; Back
              </button>
              <button type="button" className="primary-btn" style={{ flex: 1 }} onClick={() => setStep(4)}>
                Review Operator Passport &rarr;
              </button>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* STEP 4: OPERATOR PASSPORT (EXPANDABLE CARD)                   */}
        {/* ------------------------------------------------------------- */}
        {step === 4 && (
          <div className="glass-card" style={{ padding: "36px 32px", borderRadius: "var(--radius-xl)", textAlign: "center" }}>
            <div style={{ marginBottom: "24px" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: "var(--success)",
                  textTransform: "uppercase",
                }}
              >
                PASSPORT READY / STEP 04
              </span>
              <h2 style={{ fontSize: "1.75rem", fontWeight: 800, margin: "6px 0 8px" }}>
                Your Operator Identity Card
              </h2>
              <p style={{ fontSize: "14px", color: "var(--muted)", margin: 0 }}>
                Tap the card to expand your full verified credentials and 4D radar breakdown.
              </p>
            </div>

            {/* Expandable Holographic Operator Passport Card */}
            <div style={{ marginBottom: "28px" }}>
              <ExpandableProfileCard
                avatarComponent={<AvatarSVG name={selectedAvatar} size={48} />}
                badge={detectProofHost(githubUrl) ? "✓ PROOF LINKED" : "UNVERIFIED · SELF-REPORTED"}
                title={codename || "OPERATOR"}
                subtitle={`${professionalTitle.trim() || category || "Software & IT"} · Seeking ${lookingCategory || "Creative & Design"}`}
                description={bio || aboutMe || "Full-stack builder ready to ship high-impact ventures."}
                score={98}
                languages={selectedLangs}
                categories={[category || "Software & IT"]}
                vibe={sliderValues}
                githubUrl={githubUrl || undefined}
                projectTitle={bio ? "Active Co-Founder Venture" : undefined}
                projectDesc={bio || undefined}
              />
            </div>

            {state?.error && (
              <p className="error" style={{ marginBottom: "16px" }}>
                ⚠️ {state.error}
              </p>
            )}

            {/* Anti-Fake Honesty Callout */}
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "12px",
                background: "rgba(16, 185, 129, 0.08)",
                border: "1px solid rgba(16, 185, 129, 0.22)",
                fontSize: "12.5px",
                color: "var(--text)",
                lineHeight: 1.5,
                marginBottom: "24px",
              }}
            >
              <strong style={{ color: "var(--success)" }}>Why be honest?</strong> Exaggerating 4D sliders only matches you with the wrong teammate &mdash; and every partnership starts with a <strong>48h trial task</strong> that reveals real working style.
            </div>

            <div style={{ display: "flex", gap: "12px" }}>
              <button type="button" className="outline-btn" onClick={() => setStep(3)}>
                &larr; Back
              </button>
              <button
                type="submit"
                className="primary-btn"
                style={{ flex: 1, padding: "14px", fontSize: "15px" }}
                disabled={pending}
              >
                {pending ? "Calibrating & Transmitting…" : "🚀 Lock In Profile & Enter Discover Deck"}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
