import { createClient } from "@/lib/supabase/server";
import type { Profile, VibeAnswers } from "@/lib/types";
import { isValidCategory } from "@/lib/types";
import { createClient as createPlainClient } from "@supabase/supabase-js";

type ProfileRow = {
  id: string;
  codename: string;
  full_name?: string | null;
  location?: string | null;
  linkedin_url?: string | null;
  spoken_languages?: string[];
  industry_category?: string | null;
  professional_title?: string | null;
  looking_for_category?: string | null;
  looking_for_title?: string | null;
  intent_filter?: string | null;
  bio?: string | null;
  college_name?: string | null;
  city?: string | null;
  graduation_year?: string | null;
  college_verified?: boolean | null;
  onboarding_complete: boolean;
};

function asProfile(
  row: ProfileRow,
  contactUrl?: string | null,
  paymentLink?: string | null
): Profile {
  return {
    id: row.id,
    codename: row.codename,
    full_name: row.full_name || null,
    location: row.location || null,
    phone_number: null,
    linkedin_url: row.linkedin_url || null,
    spoken_languages: row.spoken_languages || [],
    industry_category: row.industry_category && isValidCategory(row.industry_category) ? row.industry_category : null,
    professional_title: row.professional_title || null,
    looking_for_category: row.looking_for_category && isValidCategory(row.looking_for_category) ? row.looking_for_category : null,
    looking_for_title: row.looking_for_title || null,
    intent_filter: row.intent_filter || null,
    bio: row.bio || null,
    contact_url: contactUrl ?? null,
    payment_link: paymentLink ?? null,
    college_name: row.college_name || null,
    city: row.city || null,
    graduation_year: row.graduation_year || null,
    college_verified: Boolean(row.college_verified),
    onboarding_complete: row.onboarding_complete,
  };
}

const BASE_PROFILE_SELECT =
  "id, codename, bio, onboarding_complete, full_name, location, linkedin_url, spoken_languages, industry_category, professional_title, looking_for_category, looking_for_title, intent_filter";
const CAMPUS_PROFILE_SELECT = `${BASE_PROFILE_SELECT}, college_name, city, graduation_year, college_verified`;

export async function getSessionUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function getOwnProfile() {
  const { supabase, user } = await getSessionUser();
  if (!user) return { user: null, profile: null, vibe: null, supabase };

  const [
    profileRes,
    { data: vibeRow },
    { data: linkRow },
    { data: projectRow },
    privateRes,
  ] = await Promise.all([
    supabase.from("profiles").select(CAMPUS_PROFILE_SELECT).eq("id", user.id).maybeSingle(),
    supabase.from("vibe_answers").select("pace, comms, risk, energy").eq("user_id", user.id).maybeSingle(),
    supabase.from("profile_links").select("contact_url").eq("user_id", user.id).maybeSingle(),
    supabase.from("projects").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("profile_private").select("stripe_account_id").eq("user_id", user.id).maybeSingle(),
  ]);

  let profileRow = profileRes.data as ProfileRow | null;
  if (profileRes.error) {
    const fallback = await supabase
      .from("profiles")
      .select(BASE_PROFILE_SELECT)
      .eq("id", user.id)
      .maybeSingle();
    profileRow = (fallback.data as ProfileRow | null) ?? null;
  }

  const paymentLink = privateRes.error ? null : privateRes.data?.stripe_account_id ?? null;

  return {
    user,
    profile: profileRow ? asProfile(profileRow, linkRow?.contact_url, paymentLink) : null,
    vibe: (vibeRow as VibeAnswers | null) ?? null,
    project: (projectRow as import("@/lib/types").Project | null) ?? null,
    supabase,
  };
}

/**
 * loadCompletedOperators — fetches all onboarded profiles, vibes, and projects
 * using the authenticated server client so Postgres RLS allows reads.
 */
export async function loadCompletedOperators(
  supabaseClient?: Awaited<ReturnType<typeof createClient>>
) {
  const supabase = supabaseClient ?? (await createClient());

  const [
    profilesRes,
    { data: vibes },
    { data: projects },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(CAMPUS_PROFILE_SELECT)
      .eq("onboarding_complete", true),
    supabase.from("vibe_answers").select("user_id, pace, comms, risk, energy"),
    supabase.from("projects").select("*"),
  ]);

  let profiles = (profilesRes.data as ProfileRow[] | null) ?? [];
  if (profilesRes.error) {
    const fallback = await supabase
      .from("profiles")
      .select(BASE_PROFILE_SELECT)
      .eq("onboarding_complete", true);
    profiles = (fallback.data as ProfileRow[] | null) ?? [];
  }

  const vibeByUser = new Map<string, VibeAnswers>();
  for (const row of vibes ?? []) {
    vibeByUser.set(row.user_id, {
      pace: row.pace,
      comms: row.comms,
      risk: row.risk,
      energy: row.energy,
    });
  }

  const projectByUser = new Map<string, import("@/lib/types").Project>();
  for (const row of projects ?? []) {
    projectByUser.set(row.user_id, row);
  }

  return profiles
    .map((p) => asProfile(p))
    .filter((p): p is Profile & { industry_category: string; professional_title: string; looking_for_category: string; looking_for_title: string } =>
      Boolean(p.industry_category && p.professional_title && p.looking_for_category && p.looking_for_title)
    )
    .flatMap((profile) => {
      const vibe = vibeByUser.get(profile.id);
      const project = projectByUser.get(profile.id) ?? null;
      return vibe ? [{ profile, vibe, project }] : [];
    });
}

export async function loadBlockedUserIds(
  supabaseClient: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<Set<string>> {
  const { data, error } = await supabaseClient
    .from("user_blocks")
    .select("blocked_id")
    .eq("blocker_id", userId);

  if (error || !data) return new Set();
  return new Set(data.map((r) => r.blocked_id as string));
}

// Fetch a handful of completed profiles for the public sneak-peek marquee (strictly non-PII fields)
export async function loadSneakPeekProfiles(): Promise<Array<{ codename: string; professional_title: string; industry_category: string; intent_filter: string | null }>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase =
    url && serviceKey && !serviceKey.includes("your-service-role")
      ? createPlainClient(url, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("codename, professional_title, industry_category, intent_filter")
    .eq("onboarding_complete", true)
    .not("professional_title", "is", null)
    .not("industry_category", "is", null)
    .limit(20);

  return (data ?? []).map((row) => ({
    codename: row.codename,
    professional_title: row.professional_title ?? "Builder",
    industry_category: row.industry_category ?? "Other",
    intent_filter: row.intent_filter ?? null,
  }));
}
