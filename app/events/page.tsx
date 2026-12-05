import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { EventsHub } from "@/components/EventsHub";
import { getOwnProfile } from "@/lib/data";
import type { HackathonEvent, SquadPost } from "@/lib/types";

const SAMPLE_EVENTS: HackathonEvent[] = [
  {
    id: "sample-sih",
    title: "Smart India Hackathon (Campus & City Rounds)",
    city: "Mumbai",
    college_name: "Campus Internal Round",
    mode: "in_person",
    event_date: null,
    max_team_size: 6,
    registration_url: "https://www.sih.gov.in",
    description: "Build working software or hardware solutions for national problem statements. Great fit for mixed Frontend, Backend, ML, and UI/UX squads.",
    created_by: "sample",
    created_at: new Date().toISOString(),
    is_sample: true,
  },
  {
    id: "sample-eth-global",
    title: "City Weekend AI & Web Buildathon",
    city: "Bengaluru",
    college_name: null,
    mode: "hybrid",
    event_date: null,
    max_team_size: 4,
    registration_url: null,
    description: "48-hour weekend sprint for students and indie builders to ship a real prototype and demo live on Sunday evening.",
    created_by: "sample",
    created_at: new Date().toISOString(),
    is_sample: true,
  },
];

export default async function EventsPage() {
  const { user, profile, supabase } = await getOwnProfile();

  let events: HackathonEvent[] = [];
  let squads: SquadPost[] = [];
  let needsMigrationNotice = false;

  if (user) {
    const [eventsRes, squadsRes] = await Promise.all([
      supabase
        .from("hackathon_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("squad_posts")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (eventsRes.error || squadsRes.error) {
      needsMigrationNotice = true;
      events = SAMPLE_EVENTS;
    } else {
      events = (eventsRes.data ?? []) as HackathonEvent[];
      const rawSquads = (squadsRes.data ?? []) as SquadPost[];

      const leaderIds = Array.from(new Set(rawSquads.map((s) => s.leader_id)));
      if (leaderIds.length > 0) {
        const { data: leaders } = await supabase
          .from("profiles")
          .select("id, codename, college_name, city, linkedin_url, college_verified")
          .in("id", leaderIds);

        const leaderMap = new Map((leaders ?? []).map((l) => [l.id, l]));
        squads = rawSquads.map((s) => ({
          ...s,
          leader: leaderMap.get(s.leader_id) ?? null,
        }));
      } else {
        squads = rawSquads;
      }

      if (events.length === 0) {
        events = SAMPLE_EVENTS;
      }
    }
  } else {
    events = SAMPLE_EVENTS;
  }

  return (
    <div className="site" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader current="events" signedIn={Boolean(user)} />

      <main className="wrap" style={{ padding: "36px 24px 80px", flex: 1 }}>
        <div style={{ marginBottom: "28px" }}>
          <div className="badge-pill" style={{ marginBottom: "10px" }}>
            <span>CAMPUS &amp; CITY HACKATHONS</span>
          </div>
          <h1 style={{ fontSize: "clamp(1.85rem, 4vw, 2.5rem)", fontWeight: 800, color: "var(--text-bright)", margin: "0 0 8px" }}>
            Find your hackathon <span className="gradient-text">squad</span>
          </h1>
          <p className="sub" style={{ margin: 0, fontSize: "14.5px", maxWidth: "660px" }}>
            Browse upcoming college and city hackathons, see which teams need your exact role, and verify proof-of-work before teaming up. 100% free for students.
          </p>
        </div>

        <EventsHub
          initialEvents={events}
          initialSquads={squads}
          signedIn={Boolean(user)}
          currentUserId={user?.id ?? null}
          userCity={profile?.city ?? null}
          userCollege={profile?.college_name ?? null}
          needsMigrationNotice={needsMigrationNotice}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
