"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Calendar, MapPin, Plus, ShieldCheck, Users, X } from "lucide-react";
import { RxArrowTopRight } from "react-icons/rx";
import { createHackathonEvent, createSquadPost, sendConnect } from "@/lib/actions";
import { HACKATHON_ROLES, type HackathonEvent, type SquadPost } from "@/lib/types";
import { sanitizeHttpsUrl } from "@/lib/utils";

type Props = {
  initialEvents: HackathonEvent[];
  initialSquads: SquadPost[];
  signedIn: boolean;
  currentUserId: string | null;
  userCity: string | null;
  userCollege: string | null;
  needsMigrationNotice: boolean;
};

export function EventsHub({
  initialEvents,
  initialSquads,
  signedIn,
  currentUserId,
  userCity,
  userCollege,
  needsMigrationNotice,
}: Props) {
  const [events, setEvents] = useState<HackathonEvent[]>(initialEvents);
  const [squads, setSquads] = useState<SquadPost[]>(initialSquads);
  const [search, setSearch] = useState("");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<"all" | "in_person" | "online" | "hybrid">("all");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, startTransition] = useTransition();

  // Post Event modal state
  const [showEventModal, setShowEventModal] = useState(false);
  const [evTitle, setEvTitle] = useState("");
  const [evCity, setEvCity] = useState(userCity || "");
  const [evCollege, setEvCollege] = useState(userCollege || "");
  const [evMode, setEvMode] = useState<"in_person" | "online" | "hybrid">("in_person");
  const [evDate, setEvDate] = useState("");
  const [evMaxTeam, setEvMaxTeam] = useState(4);
  const [evUrl, setEvUrl] = useState("");
  const [evDesc, setEvDesc] = useState("");

  // Post Squad modal state
  const [squadEvent, setSquadEvent] = useState<HackathonEvent | null>(null);
  const [teamName, setTeamName] = useState("");
  const [rolesNeeded, setRolesNeeded] = useState<string[]>(["UI / UX Design"]);
  const [slotsOpen, setSlotsOpen] = useState(1);
  const [squadPitch, setSquadPitch] = useState("");

  // Track joined/requested squads locally
  const [requestedLeaders, setRequestedLeaders] = useState<Record<string, string>>({});

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const ev of events) {
      if (ev.city) set.add(ev.city);
    }
    return Array.from(set);
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (cityFilter !== "all" && ev.city.toLowerCase() !== cityFilter.toLowerCase()) return false;
      if (modeFilter !== "all" && ev.mode !== modeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${ev.title} ${ev.city} ${ev.college_name || ""} ${ev.description || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, cityFilter, modeFilter, search]);

  function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const fd = new FormData();
    fd.append("title", evTitle);
    fd.append("city", evCity);
    fd.append("college_name", evCollege);
    fd.append("mode", evMode);
    fd.append("event_date", evDate);
    fd.append("max_team_size", String(evMaxTeam));
    fd.append("registration_url", evUrl);
    fd.append("description", evDesc);

    startTransition(async () => {
      const res = await createHackathonEvent(fd);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.event) {
        setEvents((prev) => [res.event!, ...prev]);
        setSuccess(`Published "${res.event.title}"!`);
      }
      setShowEventModal(false);
      setEvTitle("");
      setEvDesc("");
      setEvUrl("");
    });
  }

  function handleCreateSquad(e: React.FormEvent) {
    e.preventDefault();
    if (!squadEvent) return;
    setError("");
    setSuccess("");
    const fd = new FormData();
    fd.append("event_id", squadEvent.id);
    fd.append("team_name", teamName);
    fd.append("roles_needed", rolesNeeded.join(","));
    fd.append("slots_open", String(slotsOpen));
    fd.append("pitch", squadPitch);

    startTransition(async () => {
      const res = await createSquadPost(fd);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.squad) {
        setSquads((prev) => [res.squad!, ...prev]);
        setSuccess(`Squad "${res.squad.team_name}" posted!`);
      }
      setSquadEvent(null);
      setTeamName("");
      setSquadPitch("");
    });
  }

  function handleRequestJoin(squad: SquadPost) {
    if (!signedIn) {
      setError("Please sign in to request to join a hackathon squad.");
      return;
    }
    if (squad.leader_id === currentUserId) return;
    setError("");
    startTransition(async () => {
      const res = await sendConnect(squad.leader_id);
      if (res.error) {
        setError(res.error);
        return;
      }
      setRequestedLeaders((prev) => ({
        ...prev,
        [squad.id]: res.status === "accepted" ? "Connected! Open Messages" : "Signal Sent",
      }));
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {needsMigrationNotice && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "12px",
            background: "rgba(245, 158, 11, 0.1)",
            border: "1px solid rgba(245, 158, 11, 0.28)",
            color: "#b45309",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          Sample Preview: Run migration <code>014_college_city_events_squads.sql</code> in Supabase to enable live student event and squad submissions.
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            padding: "12px 16px",
            borderRadius: "12px",
            background: "var(--danger-bg, rgba(239, 68, 68, 0.12))",
            border: "1px solid var(--danger-border, rgba(239, 68, 68, 0.35))",
            color: "var(--danger, #dc2626)",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {success && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "12px",
            background: "rgba(16, 185, 129, 0.1)",
            border: "1px solid rgba(16, 185, 129, 0.3)",
            color: "#059669",
            fontSize: "13px",
            fontWeight: 700,
          }}
        >
          ✓ {success}
        </div>
      )}

      {/* Search + Filter Controls */}
      <div
        className="glass-panel"
        style={{
          padding: "18px 20px",
          borderRadius: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", justifyContent: "space-between" }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by hackathon, city (Mumbai, Bengaluru...), or college..."
            className="input"
            style={{ flex: "1 1 260px", borderRadius: "9999px", padding: "10px 18px" }}
          />

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {signedIn ? (
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  setError("");
                  setShowEventModal(true);
                }}
                style={{ borderRadius: "9999px", gap: "6px" }}
              >
                <Plus size={15} />
                <span>Post Hackathon / Event</span>
              </button>
            ) : (
              <Link href="/login?tab=signup" className="primary-btn" style={{ borderRadius: "9999px", textDecoration: "none" }}>
                Sign up free to post squad &rarr;
              </Link>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => setCityFilter("all")}
            style={{
              padding: "6px 14px",
              borderRadius: "9999px",
              fontSize: "12px",
              fontWeight: 700,
              background: cityFilter === "all" ? "var(--accent)" : "var(--surface-inset)",
              color: cityFilter === "all" ? "#fff" : "var(--muted)",
              border: "1px solid var(--stroke)",
              cursor: "pointer",
            }}
          >
            All Cities
          </button>

          {userCity && (
            <button
              type="button"
              onClick={() => setCityFilter(userCity)}
              style={{
                padding: "6px 14px",
                borderRadius: "9999px",
                fontSize: "12px",
                fontWeight: 700,
                background: cityFilter.toLowerCase() === userCity.toLowerCase() ? "var(--accent)" : "var(--surface-inset)",
                color: cityFilter.toLowerCase() === userCity.toLowerCase() ? "#fff" : "var(--muted)",
                border: "1px solid var(--stroke)",
                cursor: "pointer",
              }}
            >
              📍 My City ({userCity})
            </button>
          )}

          {cities
            .filter((c) => !userCity || c.toLowerCase() !== userCity.toLowerCase())
            .slice(0, 6)
            .map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => setCityFilter(city)}
                style={{
                  padding: "6px 14px",
                  borderRadius: "9999px",
                  fontSize: "12px",
                  fontWeight: 600,
                  background: cityFilter.toLowerCase() === city.toLowerCase() ? "var(--accent)" : "var(--surface-inset)",
                  color: cityFilter.toLowerCase() === city.toLowerCase() ? "#fff" : "var(--muted)",
                  border: "1px solid var(--stroke)",
                  cursor: "pointer",
                }}
              >
                {city}
              </button>
            ))}

          <div style={{ height: "16px", width: "1px", background: "var(--stroke)", margin: "0 4px" }} />

          {(["all", "in_person", "online", "hybrid"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              style={{
                padding: "6px 12px",
                borderRadius: "9999px",
                fontSize: "12px",
                fontWeight: 600,
                background: modeFilter === m ? "rgba(139, 92, 246, 0.14)" : "transparent",
                color: modeFilter === m ? "var(--accent-2)" : "var(--muted)",
                border: `1px solid ${modeFilter === m ? "var(--accent-2)" : "var(--stroke)"}`,
                cursor: "pointer",
              }}
            >
              {m === "all" ? "Any Format" : m === "in_person" ? "In-Person" : m === "online" ? "Online" : "Hybrid"}
            </button>
          ))}
        </div>
      </div>

      {/* Events & Open Squads List */}
      {filteredEvents.length === 0 ? (
        <div className="glass-panel" style={{ padding: "48px 24px", textAlign: "center", borderRadius: "20px" }}>
          <h3 style={{ margin: "0 0 8px", color: "var(--text-bright)" }}>No matching hackathons yet</h3>
          <p className="sub" style={{ margin: "0 0 18px" }}>
            Be the first student to post an upcoming hackathon in your college or city.
          </p>
          {signedIn && (
            <button type="button" className="primary-btn" onClick={() => setShowEventModal(true)}>
              + Post Hackathon / Event
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {filteredEvents.map((ev) => {
            const eventSquads = squads.filter((s) => s.event_id === ev.id);
            const safeRegUrl = sanitizeHttpsUrl(ev.registration_url);

            return (
              <div
                key={ev.id}
                className="glass-panel"
                style={{
                  padding: "24px",
                  borderRadius: "20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "16px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
                      <span
                        style={{
                          padding: "3px 10px",
                          borderRadius: "9999px",
                          background: "rgba(255, 61, 110, 0.1)",
                          color: "var(--accent)",
                          fontSize: "11px",
                          fontWeight: 800,
                          textTransform: "uppercase",
                        }}
                      >
                        {ev.mode.replace("_", " ")}
                      </span>
                      {ev.is_sample && (
                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: "9999px",
                            background: "rgba(245, 158, 11, 0.12)",
                            color: "#b45309",
                            fontSize: "11px",
                            fontWeight: 700,
                          }}
                        >
                          Sample Preview
                        </span>
                      )}
                      {ev.college_name && (
                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: "9999px",
                            background: "rgba(139, 92, 246, 0.1)",
                            color: "var(--accent-2)",
                            fontSize: "11px",
                            fontWeight: 700,
                          }}
                        >
                          🎓 {ev.college_name}
                        </span>
                      )}
                    </div>

                    <h3 style={{ margin: "0 0 6px", fontSize: "1.3rem", fontWeight: 800, color: "var(--text-bright)" }}>
                      {ev.title}
                    </h3>

                    <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", fontSize: "13px", color: "var(--muted)" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                        <MapPin size={14} /> {ev.city}
                      </span>
                      {ev.event_date && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                          <Calendar size={14} /> {ev.event_date}
                        </span>
                      )}
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                        <Users size={14} /> Max {ev.max_team_size} per squad
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {safeRegUrl && (
                      <a
                        href={safeRegUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="outline-btn sm"
                        style={{ display: "inline-flex", alignItems: "center", gap: "4px", textDecoration: "none" }}
                      >
                        <span>Official Event</span>
                        <RxArrowTopRight size={13} />
                      </a>
                    )}
                    {signedIn && !ev.is_sample && (
                      <button
                        type="button"
                        className="primary-btn sm"
                        onClick={() => {
                          setError("");
                          setSquadEvent(ev);
                        }}
                      >
                        + Post Your Squad
                      </button>
                    )}
                  </div>
                </div>

                {ev.description && (
                  <p style={{ margin: 0, fontSize: "13.5px", color: "var(--muted)", lineHeight: 1.55 }}>
                    {ev.description}
                  </p>
                )}

                {/* Open Squads for this Event */}
                <div style={{ borderTop: "1px solid var(--stroke)", paddingTop: "14px" }}>
                  <div style={{ fontSize: "12px", fontWeight: 800, color: "var(--dim)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "10px" }}>
                    Open Squads Looking for Teammates ({eventSquads.length})
                  </div>

                  {eventSquads.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "13px", color: "var(--dim)" }}>
                      No squads posted for this event yet. Click &ldquo;+ Post Your Squad&rdquo; to recruit teammates!
                    </p>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "12px" }}>
                      {eventSquads.map((sq) => {
                        const isMine = sq.leader_id === currentUserId;
                        const statusLabel = requestedLeaders[sq.id];
                        const safeProof = sanitizeHttpsUrl(sq.leader?.linkedin_url);

                        return (
                          <div
                            key={sq.id}
                            style={{
                              padding: "14px",
                              borderRadius: "14px",
                              background: "var(--surface-inset)",
                              border: "1px solid var(--stroke)",
                              display: "flex",
                              flexDirection: "column",
                              gap: "10px",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                              <div>
                                <div style={{ fontWeight: 800, fontSize: "14px", color: "var(--text-bright)" }}>
                                  {sq.team_name}
                                </div>
                                <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                                  Lead: <strong>{sq.leader?.codename || "Builder"}</strong>
                                  {sq.leader?.college_name ? ` · ${sq.leader.college_name}` : ""}
                                </div>
                              </div>
                              <span
                                style={{
                                  padding: "2px 8px",
                                  borderRadius: "9999px",
                                  background: "rgba(16, 185, 129, 0.12)",
                                  color: "#059669",
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {sq.slots_open} {sq.slots_open === 1 ? "slot" : "slots"} open
                              </span>
                            </div>

                            <p style={{ margin: 0, fontSize: "12.5px", color: "var(--text)", lineHeight: 1.45 }}>
                              {sq.pitch}
                            </p>

                            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                              {sq.roles_needed.map((role) => (
                                <span
                                  key={role}
                                  style={{
                                    padding: "2px 8px",
                                    borderRadius: "9999px",
                                    background: "rgba(255, 61, 110, 0.1)",
                                    color: "var(--accent)",
                                    fontSize: "11px",
                                    fontWeight: 700,
                                  }}
                                >
                                  Need: {role}
                                </span>
                              ))}
                              {safeProof && (
                                <a
                                  href={safeProof}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{
                                    padding: "2px 8px",
                                    borderRadius: "9999px",
                                    background: "rgba(16, 185, 129, 0.1)",
                                    color: "#059669",
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    textDecoration: "none",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "3px",
                                  }}
                                >
                                  <ShieldCheck size={11} /> Proof Linked
                                </a>
                              )}
                            </div>

                            {!ev.is_sample && !isMine && (
                              <button
                                type="button"
                                disabled={pending || Boolean(statusLabel)}
                                onClick={() => handleRequestJoin(sq)}
                                className={statusLabel ? "outline-btn sm" : "primary-btn sm"}
                                style={{ marginTop: "auto", width: "100%" }}
                              >
                                {statusLabel || "⚡ Request to Join Squad"}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Post Hackathon / Event Modal */}
      {showEventModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(6px)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onSubmit={handleCreateEvent}
            className="glass-panel"
            style={{
              width: "100%",
              maxWidth: "480px",
              padding: "24px",
              borderRadius: "20px",
              background: "var(--surface)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>Post Hackathon / Campus Event</h3>
              <button type="button" onClick={() => setShowEventModal(false)} style={{ padding: 4, background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <input
              required
              minLength={3}
              maxLength={120}
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Event name (e.g. Smart India Hackathon 2026)"
              className="input"
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <input
                required
                minLength={2}
                value={evCity}
                onChange={(e) => setEvCity(e.target.value)}
                placeholder="City (e.g. Mumbai)"
                className="input"
              />
              <input
                value={evCollege}
                onChange={(e) => setEvCollege(e.target.value)}
                placeholder="College (optional)"
                className="input"
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <select value={evMode} onChange={(e) => setEvMode(e.target.value as "in_person" | "online" | "hybrid")} className="input">
                <option value="in_person">In-Person</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
              <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="input" />
              <input
                type="number"
                min={2}
                max={10}
                value={evMaxTeam}
                onChange={(e) => setEvMaxTeam(Number(e.target.value))}
                placeholder="Max team"
                className="input"
              />
            </div>

            <input
              value={evUrl}
              onChange={(e) => setEvUrl(e.target.value)}
              placeholder="Official https:// link (Devfolio, Unstop, Devpost...)"
              className="input"
            />

            <textarea
              rows={3}
              maxLength={600}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              placeholder="Tracks, prizes, or venue details..."
              className="input"
            />

            <button type="submit" disabled={pending} className="primary-btn" style={{ width: "100%" }}>
              {pending ? "Publishing..." : "Publish Hackathon Event"}
            </button>
          </form>
        </div>
      )}

      {/* Post Squad Modal */}
      {squadEvent && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(6px)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onSubmit={handleCreateSquad}
            className="glass-panel"
            style={{
              width: "100%",
              maxWidth: "480px",
              padding: "24px",
              borderRadius: "20px",
              background: "var(--surface)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>Recruit Squad Teammates</h3>
                <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--muted)" }}>{squadEvent.title}</p>
              </div>
              <button type="button" onClick={() => setSquadEvent(null)} style={{ padding: 4, background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "10px" }}>
              <input
                required
                minLength={2}
                maxLength={80}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Squad name (e.g. ByteBuilders)"
                className="input"
              />
              <input
                type="number"
                min={1}
                max={8}
                value={slotsOpen}
                onChange={(e) => setSlotsOpen(Number(e.target.value))}
                placeholder="Open slots"
                className="input"
              />
            </div>

            <div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--muted)", marginBottom: "6px" }}>
                Roles You Need
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {HACKATHON_ROLES.map((role) => {
                  const selected = rolesNeeded.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() =>
                        setRolesNeeded((prev) =>
                          prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
                        )
                      }
                      style={{
                        padding: "5px 10px",
                        borderRadius: "9999px",
                        fontSize: "11px",
                        fontWeight: 700,
                        border: `1px solid ${selected ? "var(--accent)" : "var(--stroke)"}`,
                        background: selected ? "var(--accent-subtle)" : "var(--surface-inset)",
                        color: selected ? "var(--accent)" : "var(--muted)",
                        cursor: "pointer",
                      }}
                    >
                      {selected ? "✓ " : "+ "}
                      {role}
                    </button>
                  );
                })}
              </div>
            </div>

            <textarea
              required
              minLength={10}
              maxLength={400}
              rows={3}
              value={squadPitch}
              onChange={(e) => setSquadPitch(e.target.value)}
              placeholder="What are you building and what work ethic are you looking for? (min 10 chars)"
              className="input"
            />

            <button type="submit" disabled={pending} className="primary-btn" style={{ width: "100%" }}>
              {pending ? "Posting..." : "Post Open Squad"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
