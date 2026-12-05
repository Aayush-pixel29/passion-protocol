"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  type ConnectState,
  type HackathonEvent,
  type Message,
  type PartnershipContract,
  type PartnershipStatus,
  type SquadPost,
  type WorkspaceTask,
} from "@/lib/types";
import { stripe } from "@/lib/stripe";
import { isCollegeEmail, sanitizeHttpsUrl } from "@/lib/utils";
import { z } from "zod";

const vibeSchema = z.object({
  pace: z.number().int().min(1).max(5),
  comms: z.number().int().min(1).max(5),
  risk: z.number().int().min(1).max(5),
  energy: z.number().int().min(1).max(5),
});

const projectSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().min(10).max(1000),
  budget_range: z.string().max(100).optional().nullable(),
});

const messageSchema = z.string().min(1, "Message cannot be empty.").max(2000, "Message is too long (2000 character limit).");

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODENAME_RE = /^[A-Z0-9_]{2,32}$/;

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function deleteAccount(): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Session expired." };
  }

  // Calls the RPC created in 003_delete_user.sql
  const { error } = await supabase.rpc("delete_user");
  
  if (error) {
    return { error: error.message };
  }
  
  await supabase.auth.signOut();
  redirect("/");
}

export async function saveOnboarding(formData: FormData): Promise<{ error: string } | void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Session expired. Sign in again." };
  }

  const rawName = String(formData.get("codename") ?? "").trim();
  const codename = rawName.replace(/\s+/g, "_").toUpperCase();
  
  // Identity fields (never store phone_number publicly — data minimization)
  const full_name = String(formData.get("full_name") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const rawLinkedin = String(formData.get("linkedin_url") ?? "").trim();
  const linkedin_url = rawLinkedin ? sanitizeHttpsUrl(rawLinkedin) : null;
  if (rawLinkedin && !linkedin_url) {
    return { error: "Proof-of-Work link must be a valid https:// URL." };
  }

  const college_name = String(formData.get("college_name") ?? "").trim().slice(0, 100) || null;
  const city = String(formData.get("city") ?? "").trim().slice(0, 80) || null;
  const graduation_year = String(formData.get("graduation_year") ?? "").trim().slice(0, 10) || null;
  const college_verified = isCollegeEmail(user.email);
  
  const rawLangs = String(formData.get("spoken_languages") ?? "").trim();
  const spoken_languages = rawLangs ? rawLangs.split(",").map(l => l.trim()).filter(Boolean) : [];
  
  const industry_category = String(formData.get("industry_category") ?? "");
  const professional_title = String(formData.get("professional_title") ?? "").trim();
  const looking_for_category = String(formData.get("looking_for_category") ?? "");
  const looking_for_title = String(formData.get("looking_for_title") ?? "").trim();

  // Intent filter
  const rawIntent = String(formData.get("intent_filter") ?? "").trim();
  const intent_filter = rawIntent || null;

  const bioRaw = String(formData.get("bio") ?? "").trim();
  const bio = bioRaw ? bioRaw.slice(0, 280) : null;
  const contactUrlRaw = String(formData.get("contactUrl") ?? "").trim();
  const sanitizedContact = contactUrlRaw ? sanitizeHttpsUrl(contactUrlRaw) : null;
  const contactUrl = sanitizedContact ? sanitizedContact.slice(0, 200) : null;

  if (!CODENAME_RE.test(codename)) {
    return { error: "Codename must be 2–32 letters, numbers, or underscores." };
  }
  if (!industry_category || !professional_title || !looking_for_category || !looking_for_title) {
    return { error: "Professional details are required." };
  }

  const pace = Number(formData.get("pace"));
  const comms = Number(formData.get("comms"));
  const risk = Number(formData.get("risk"));
  const energy = Number(formData.get("energy"));

  if ([pace, comms, risk, energy].some((n) => !Number.isInteger(n) || n < 1 || n > 5)) {
    return { error: "Set every vibe slider." };
  }

  const baseProfilePayload = {
    id: user.id,
    codename,
    full_name,
    location,
    phone_number: null,
    linkedin_url,
    spoken_languages,
    industry_category,
    professional_title,
    looking_for_category,
    looking_for_title,
    intent_filter,
    bio,
    onboarding_complete: true,
  };

  let { error: profileError } = await supabase.from("profiles").upsert({
    ...baseProfilePayload,
    college_name,
    city,
    graduation_year,
    college_verified,
  });

  if (profileError && (profileError.code === "42703" || profileError.message.includes("college_name"))) {
    const fallbackRes = await supabase.from("profiles").upsert(baseProfilePayload);
    profileError = fallbackRes.error;
  }

  if (profileError) {
    if (profileError.code === "23505") {
      return { error: "That codename is taken." };
    }
    return { error: profileError.message };
  }

  const { error: vibeError } = await supabase.from("vibe_answers").upsert({
    user_id: user.id,
    pace,
    comms,
    risk,
    energy,
  });

  if (vibeError) {
    return { error: vibeError.message };
  }

  const { error: linkError } = await supabase.from("profile_links").upsert({
    user_id: user.id,
    contact_url: contactUrl,
  });

  if (linkError) {
    // If profile_links table doesn't exist yet, don't block onboarding
    console.warn("profile_links upsert:", linkError.message);
  }

  revalidatePath("/discover");
  revalidatePath("/profile");
  redirect("/discover");
}

export async function updateVibeAnswers(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired. Sign in again." };

  const pace = Number(formData.get("pace"));
  const comms = Number(formData.get("comms"));
  const risk = Number(formData.get("risk"));
  const energy = Number(formData.get("energy"));

  const parsedVibe = vibeSchema.safeParse({ pace, comms, risk, energy });
  if (!parsedVibe.success) {
    return { error: "Set every vibe slider (1–5)." };
  }

  const { error } = await supabase.from("vibe_answers").upsert({
    user_id: user.id,
    pace,
    comms,
    risk,
    energy,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/profile");
  revalidatePath("/discover");
  return { success: true };
}

export async function sendConnect(toId: string): Promise<{ error?: string; status?: ConnectState }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Session expired." };
  }
  if (!isUuid(toId) || user.id === toId) {
    return { error: "Invalid partner." };
  }

  // Rate limiting: count outgoing requests in last 24h
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from("connect_requests")
    .select("*", { count: "exact", head: true })
    .eq("from_id", user.id)
    .gte("created_at", oneDayAgo);

  if (countError) {
    return { error: "Failed to verify rate limits." };
  }
  if (count !== null && count >= 30) {
    return { error: "Daily connect limit reached. You can only send 30 requests per 24 hours." };
  }

  const { data: outgoing } = await supabase
    .from("connect_requests")
    .select("id, from_id, to_id, status")
    .eq("from_id", user.id)
    .eq("to_id", toId)
    .maybeSingle();

  const { data: incoming } = await supabase
    .from("connect_requests")
    .select("id, from_id, to_id, status")
    .eq("from_id", toId)
    .eq("to_id", user.id)
    .maybeSingle();

  const existing = outgoing ?? incoming;

  if (existing) {
    if (existing.status === "accepted") {
      return { status: "accepted" };
    }
    if (existing.status === "declined") {
      return { status: "declined" };
    }
    if (existing.from_id === toId && existing.status === "pending") {
      const { error } = await supabase
        .from("connect_requests")
        .update({ status: "accepted" })
        .eq("id", existing.id);
      if (error) return { error: error.message };
      revalidatePath("/discover");
      revalidatePath("/profile");
      return { status: "accepted" };
    }
    return { status: "outgoing_pending" };
  }

  const { error } = await supabase.from("connect_requests").insert({
    from_id: user.id,
    to_id: toId,
    status: "pending",
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/discover");
  revalidatePath("/profile");
  return { status: "outgoing_pending" };
}

export async function respondToConnect(
  fromId: string,
  decision: "accepted" | "declined"
): Promise<{ error?: string; status?: ConnectState }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Session expired." };
  if (!isUuid(fromId) || user.id === fromId) return { error: "Invalid partner." };

  const { data: existing } = await supabase
    .from("connect_requests")
    .select("id, status")
    .eq("from_id", fromId)
    .eq("to_id", user.id)
    .maybeSingle();

  if (!existing || existing.status !== "pending") {
    return { error: "No pending request from that operator." };
  }

  const { error } = await supabase
    .from("connect_requests")
    .update({ status: decision })
    .eq("id", existing.id);

  if (error) return { error: error.message };

  revalidatePath("/discover");
  revalidatePath("/profile");
  return { status: decision };
}

export async function saveProject(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const budget_range = String(formData.get("budget_range") ?? "").trim();

  const parsedProject = projectSchema.safeParse({ title, description, budget_range });
  if (!parsedProject.success) {
    return { error: "Invalid project details. Title must be 3-100 chars, description 10-1000 chars." };
  }

  const { error } = await supabase.from("projects").upsert({
    user_id: user.id,
    title,
    description,
    budget_range: budget_range || null,
  });

  if (error) return { error: error.message };
  revalidatePath("/profile");
  revalidatePath("/discover");
  return {};
}

export async function sendMessage(
  receiverId: string,
  content: string
): Promise<{ error?: string; message?: Message }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };

  const parsedMessage = messageSchema.safeParse(content.trim());
  if (!parsedMessage.success) {
    return { error: parsedMessage.error.issues[0]?.message || "Invalid message" };
  }

  // Rate limiting: block rapid-fire spam without impacting real conversation pace
  const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from("messages")
    .select("*", { count: "exact", head: true })
    .eq("sender_id", user.id)
    .gte("created_at", oneMinuteAgo);

  if (countError) {
    return { error: "Failed to verify rate limits." };
  }
  if (count !== null && count >= 20) {
    return { error: "You're sending messages too fast. Wait a moment and try again." };
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_id: user.id,
      receiver_id: receiverId,
      content: content.trim(),
    })
    .select("*")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/messages");
  return { message: data as Message };
}

export async function proposePartnership(
  formData: FormData
): Promise<{ error?: string; contract?: PartnershipContract }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };

  const connectRequestId = String(formData.get("connect_request_id"));
  const proposedTo = String(formData.get("proposed_to"));
  const priceAmount = Number(formData.get("price_amount"));
  const deliverables = String(formData.get("deliverables")).trim();
  const contractType = String(formData.get("contract_type") || "custom").trim();
  const revenueSplitA = Number(formData.get("revenue_split_a") || 50);
  const revenueSplitB = Number(formData.get("revenue_split_b") || 50);
  const platformFeePct = Number(formData.get("platform_fee_pct") || 20);

  if (priceAmount < 0) return { error: "Price cannot be negative." };
  if (!deliverables) return { error: "Deliverables are required." };
  if (revenueSplitA + revenueSplitB > 100) return { error: "Revenue splits cannot exceed 100%." };
  if (platformFeePct < 0 || platformFeePct > 100) return { error: "Platform fee must be 0-100%." };

  const { data, error } = await supabase
    .from("partnership_contracts")
    .insert({
    connect_request_id: connectRequestId,
    proposed_by: user.id,
    proposed_to: proposedTo,
    price_amount: priceAmount,
    deliverables,
    contract_type: contractType,
    revenue_split_a: revenueSplitA,
    revenue_split_b: revenueSplitB,
    platform_fee_pct: platformFeePct,
  })
    .select("*")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/messages");
  return { contract: data as PartnershipContract };
}

export async function respondToPartnership(
  contractId: string,
  decision: Extract<PartnershipStatus, "accepted" | "declined">
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };
  if (!isUuid(contractId)) return { error: "Invalid contract." };

  const { data: row, error: loadError } = await supabase
    .from("partnership_contracts")
    .select("id, proposed_to, status")
    .eq("id", contractId)
    .maybeSingle();

  if (loadError) return { error: loadError.message };
  if (!row) return { error: "Contract not found." };
  if (row.proposed_to !== user.id) return { error: "Only the recipient can accept or decline." };
  if (row.status !== "pending") return { error: "This proposal is no longer pending." };

  const { error } = await supabase
    .from("partnership_contracts")
    .update({ status: decision })
    .eq("id", contractId)
    .eq("proposed_to", user.id)
    .eq("status", "pending");

  if (error) return { error: error.message };
  revalidatePath("/messages");
  revalidatePath("/profile");
  revalidatePath(`/workspace/${contractId}`);
  return {};
}

export async function createCheckoutSession(contractId: string): Promise<{ error?: string; url?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };

  const { data: contract, error: contractError } = await supabase
    .from("partnership_contracts")
    .select("*")
    .eq("id", contractId)
    .single();

  if (contractError || !contract) return { error: "Contract not found." };
  if (contract.status !== "accepted") return { error: "Contract must be accepted first." };
  if (contract.payment_status === "paid") return { error: "Contract is already paid." };

  const recipientId = contract.proposed_by === user.id ? contract.proposed_to : contract.proposed_by;

  const { data: recipientPrivate } = await supabase
    .from("profile_private")
    .select("stripe_account_id")
    .eq("user_id", recipientId)
    .maybeSingle();

  if (!recipientPrivate?.stripe_account_id) {
    return { error: "The partner has not set up their Stripe account to receive payments." };
  }

  const priceAmount = contract.price_amount;
  if (priceAmount <= 0) return { error: "Price must be greater than 0." };

  // Calculate the platform fee (20%)
  const platformFeePct = contract.platform_fee_pct || 20;
  const applicationFeeAmount = Math.round(priceAmount * 100 * (platformFeePct / 100));

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Micro-Contract Milestone Payment",
              description: contract.deliverables,
            },
            unit_amount: Math.round(priceAmount * 100), // Stripe expects cents
          },
          quantity: 1,
        },
      ],
      payment_intent_data: {
        application_fee_amount: applicationFeeAmount,
        transfer_data: {
          destination: recipientPrivate.stripe_account_id,
        },
      },
      metadata: {
        contractId: contract.id,
      },
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/workspace/${contract.id}?payment=success`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/workspace/${contract.id}?payment=canceled`,
    }, {
      idempotencyKey: `checkout_${contract.id}`,
    });

    return { url: session.url! };
  } catch (err: unknown) {
    console.error("Stripe Error:", err);
    return { error: (err as Error).message };
  }
}
export async function savePaymentLink(paymentLink: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };

  const cleaned = paymentLink.trim();
  if (!cleaned) return { error: "Payment info cannot be empty." };

  const { error } = await supabase
    .from("profile_private")
    .upsert({ user_id: user.id, stripe_account_id: cleaned });

  if (error) {
    return { error: error.message };
  }
  revalidatePath("/profile");
  return {};
}

export async function markContractAsPaid(contractId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };

  const { error } = await supabase
    .from("partnership_contracts")
    .update({ payment_status: "paid" })
    .eq("id", contractId)
    .or(`proposed_by.eq.${user.id},proposed_to.eq.${user.id}`);

  if (error) return { error: error.message };
  revalidatePath(`/workspace/${contractId}`);
  return {};
}

export async function createWorkspaceTask(
  contractId: string,
  taskData: {
    title: string;
    description?: string;
    assignee_id?: string | null;
    status?: "todo" | "in_progress" | "review" | "approved";
    priority?: "low" | "medium" | "high" | "urgent";
    tool_type?: "github" | "vscode" | "supabase" | "figma" | "general";
  }
): Promise<{ error?: string; task?: WorkspaceTask }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };
  if (!taskData.title.trim()) return { error: "Task title cannot be empty." };

  const { data, error } = await supabase
    .from("workspace_tasks")
    .insert({
      contract_id: contractId,
      title: taskData.title.trim(),
      description: taskData.description?.trim() || null,
      assignee_id: taskData.assignee_id && isUuid(taskData.assignee_id) ? taskData.assignee_id : null,
      status: taskData.status || "todo",
      priority: taskData.priority || "medium",
      tool_type: taskData.tool_type || "general",
    })
    .select("*")
    .single();

  if (error) return { error: error.message };
  revalidatePath(`/workspace/${contractId}`);

  const mappedTask: WorkspaceTask = {
    id: data.id,
    contract_id: data.contract_id,
    title: data.title,
    description: data.description || undefined,
    assignee_id: data.assignee_id,
    assigned_to: data.assignee_id || user.id,
    assigned_by: user.id,
    status: data.status,
    priority: data.priority,
    tool_type: data.tool_type,
    deliverable_url: data.deliverable_url,
    deliverable_notes: data.deliverable_notes,
    ai_verification: data.ai_verification,
    approved_by_partner: data.approved_by_partner,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
  return { task: mappedTask };
}

export async function updateWorkspaceTask(
  taskId: string,
  contractId: string,
  updates: Partial<WorkspaceTask>
): Promise<{ error?: string; task?: WorkspaceTask }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };

  const payload: Record<string, unknown> = {};
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.assignee_id !== undefined) {
    payload.assignee_id = updates.assignee_id && isUuid(updates.assignee_id) ? updates.assignee_id : null;
  }
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.tool_type !== undefined) payload.tool_type = updates.tool_type;
  if (updates.deliverable_url !== undefined) payload.deliverable_url = updates.deliverable_url;
  if (updates.deliverable_notes !== undefined) payload.deliverable_notes = updates.deliverable_notes;
  if (updates.ai_verification !== undefined) payload.ai_verification = updates.ai_verification;
  if (updates.approved_by_partner !== undefined) payload.approved_by_partner = updates.approved_by_partner;

  const { data, error } = await supabase
    .from("workspace_tasks")
    .update(payload)
    .eq("id", taskId)
    .select("*")
    .single();

  if (error) return { error: error.message };
  revalidatePath(`/workspace/${contractId}`);

  const mappedTask: WorkspaceTask = {
    id: data.id,
    contract_id: data.contract_id,
    title: data.title,
    description: data.description || undefined,
    assignee_id: data.assignee_id,
    assigned_to: data.assignee_id || user.id,
    assigned_by: user.id,
    status: data.status,
    priority: data.priority,
    tool_type: data.tool_type,
    deliverable_url: data.deliverable_url,
    deliverable_notes: data.deliverable_notes,
    ai_verification: data.ai_verification,
    approved_by_partner: data.approved_by_partner,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
  return { task: mappedTask };
}

export async function deleteWorkspaceTask(
  taskId: string,
  contractId: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };

  const { error } = await supabase
    .from("workspace_tasks")
    .delete()
    .eq("id", taskId);

  if (error) return { error: error.message };
  revalidatePath(`/workspace/${contractId}`);
  return {};
}

export async function blockUser(
  blockedId: string,
  reason?: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired." };
  if (!isUuid(blockedId) || blockedId === user.id) {
    return { error: "Invalid user." };
  }

  const { error } = await supabase.from("user_blocks").upsert(
    {
      blocker_id: user.id,
      blocked_id: blockedId,
      reason: reason?.trim().slice(0, 280) || "Reported / blocked by user",
    },
    { onConflict: "blocker_id,blocked_id" }
  );

  if (error) return { error: error.message };
  revalidatePath("/discover");
  revalidatePath("/messages");
  revalidatePath("/events");
  return {};
}

const eventSchema = z.object({
  title: z.string().min(3, "Event title must be at least 3 characters.").max(120),
  city: z.string().min(2, "City is required.").max(80),
  college_name: z.string().max(120).optional().nullable(),
  mode: z.enum(["in_person", "online", "hybrid"]),
  event_date: z.string().optional().nullable(),
  max_team_size: z.number().int().min(2).max(10),
  description: z.string().max(600).optional().nullable(),
});

export async function createHackathonEvent(
  formData: FormData
): Promise<{ error?: string; event?: HackathonEvent }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in to post an event." };

  const title = String(formData.get("title") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const college_name = String(formData.get("college_name") ?? "").trim() || null;
  const mode = String(formData.get("mode") ?? "in_person") as "in_person" | "online" | "hybrid";
  const event_date = String(formData.get("event_date") ?? "").trim() || null;
  const max_team_size = Number(formData.get("max_team_size") || 4);
  const description = String(formData.get("description") ?? "").trim() || null;
  const rawUrl = String(formData.get("registration_url") ?? "").trim();
  const registration_url = rawUrl ? sanitizeHttpsUrl(rawUrl) : null;

  if (rawUrl && !registration_url) {
    return { error: "Registration link must be a valid https:// URL." };
  }

  const parsed = eventSchema.safeParse({
    title,
    city,
    college_name,
    mode,
    event_date,
    max_team_size,
    description,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid event details." };
  }

  const { data, error } = await supabase
    .from("hackathon_events")
    .insert({
      title: parsed.data.title,
      city: parsed.data.city,
      college_name: parsed.data.college_name,
      mode: parsed.data.mode,
      event_date: parsed.data.event_date,
      max_team_size: parsed.data.max_team_size,
      registration_url,
      description: parsed.data.description,
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/events");
  return { event: data as HackathonEvent };
}

const squadSchema = z.object({
  event_id: z.string().uuid("Invalid hackathon event."),
  team_name: z.string().min(2, "Team name must be at least 2 characters.").max(80),
  roles_needed: z.array(z.string().min(1)).min(1, "Select at least 1 role you need."),
  slots_open: z.number().int().min(1).max(8),
  pitch: z.string().min(10, "Pitch must be at least 10 characters.").max(400),
});

export async function createSquadPost(
  formData: FormData
): Promise<{ error?: string; squad?: SquadPost }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in to post a squad." };

  const event_id = String(formData.get("event_id") ?? "").trim();
  const team_name = String(formData.get("team_name") ?? "").trim();
  const rawRoles = String(formData.get("roles_needed") ?? "").trim();
  const roles_needed = rawRoles
    ? rawRoles.split(",").map((r) => r.trim()).filter(Boolean)
    : [];
  const slots_open = Number(formData.get("slots_open") || 1);
  const pitch = String(formData.get("pitch") ?? "").trim();

  const parsed = squadSchema.safeParse({
    event_id,
    team_name,
    roles_needed,
    slots_open,
    pitch,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid squad details." };
  }

  const { data, error } = await supabase
    .from("squad_posts")
    .insert({
      event_id: parsed.data.event_id,
      leader_id: user.id,
      team_name: parsed.data.team_name,
      roles_needed: parsed.data.roles_needed,
      slots_open: parsed.data.slots_open,
      pitch: parsed.data.pitch,
      status: "open",
    })
    .select("*")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/events");
  return { squad: data as SquadPost };
}
