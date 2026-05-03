// app/api/webhooks/clerk/route.ts
import { Webhook } from "svix";
import { headers } from "next/headers";
import { WebhookEvent } from "@clerk/nextjs/server";
import { connectToDatabase } from "@/lib/mongodb";
import Workspace from "@/lib/models/Workspace";
import Membership from "@/lib/models/Membership";

export async function POST(req: Request) {
  const SIGNING_SECRET = process.env.CLERK_WEBHOOK_SIGNING_SECRET;

  if (!SIGNING_SECRET) {
    throw new Error(
      "Please add CLERK_WEBHOOK_SIGNING_SECRET from Clerk Dashboard to .env",
    );
  }

  // Get headers for Svix verification
  const headerPayload = await headers();
  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return new Response("Error: Missing Svix headers", { status: 400 });
  }

  // Get the body
  const payload = await req.json();
  const body = JSON.stringify(payload);

  const wh = new Webhook(SIGNING_SECRET);
  let evt: WebhookEvent;

  try {
    evt = wh.verify(body, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    }) as WebhookEvent;
  } catch (err) {
    console.error("Webhook verification failed:", err);
    return new Response("Error: Verification failed", { status: 400 });
  }

  // Handle the event
  try {
    await connectToDatabase();

    switch (evt.type) {
      case "user.created": {
        const {
          id: clerkUserId,
          email_addresses,
          first_name,
          last_name,
        } = evt.data;

        const primaryEmail =
          email_addresses.find(
            (e) => e.id === evt.data.primary_email_address_id,
          )?.email_address ?? email_addresses[0]?.email_address;

        if (!primaryEmail) {
          console.warn(`No email found for user ${clerkUserId}, skipping.`);
          return new Response("No email", { status: 200 });
        }

        // Idempotency guard: Svix delivers at-least-once, so this event may arrive twice.
        // If the user already has a membership, they already have a workspace — skip.
        const existing = await Membership.findOne({ clerkUserId });
        if (existing) {
          console.log(
            `User ${clerkUserId} already has membership, skipping create`,
          );
          return new Response("Already exists", { status: 200 });
        }

        // 14-day trial from now
        const trialEndsAt = new Date();
        trialEndsAt.setDate(trialEndsAt.getDate() + 14);

        // Create the workspace
        const workspaceName = first_name
          ? `${first_name}'s workspace`
          : "My workspace";
        const workspace = await Workspace.create({
          name: workspaceName,
          plan: "trial",
          trialEndsAt,
          prospectCap: 500,
          seatCap: 1,
        });

        // Create the membership making them the owner
        await Membership.create({
          workspaceId: workspace._id,
          clerkUserId,
          role: "owner",
          email: primaryEmail,
          firstName: first_name ?? "",
          lastName: last_name ?? "",
        });

        console.log(`Workspace + membership created for user ${clerkUserId}`);
        break;
      }

      case "user.updated": {
        const {
          id: clerkUserId,
          email_addresses,
          first_name,
          last_name,
        } = evt.data;

        const primaryEmail =
          email_addresses.find(
            (e) => e.id === evt.data.primary_email_address_id,
          )?.email_address ?? email_addresses[0]?.email_address;

        if (!primaryEmail) {
          console.warn(
            `No email found for user ${clerkUserId}, skipping update.`,
          );
          return new Response("No email", { status: 200 });
        }

        // Update cached fields on all memberships for this Clerk user.
        // updateMany because the same user could (in the future) belong to multiple workspaces.
        await Membership.updateMany(
          { clerkUserId },
          {
            $set: {
              email: primaryEmail,
              firstName: first_name ?? "",
              lastName: last_name ?? "",
            },
          },
        );

        console.log(`Membership cache updated for user ${clerkUserId}`);
        break;
      }

      case "user.deleted": {
        const { id: clerkUserId } = evt.data;
        if (!clerkUserId) break;

        // Find all memberships for this user
        const memberships = await Membership.find({ clerkUserId });

        for (const m of memberships) {
          // If the user was the owner of a workspace, delete the workspace too.
          // For v1 (single owner per workspace), this is fine. Later you may want
          // to transfer ownership instead, especially for Team plans.
          if (m.role === "owner") {
            await Workspace.deleteOne({ _id: m.workspaceId });
            console.log(`Workspace ${m.workspaceId} deleted (owner removed)`);
          }
        }

        // Delete the user's memberships
        await Membership.deleteMany({ clerkUserId });
        console.log(`Memberships deleted for user ${clerkUserId}`);
        break;
      }

      default:
        // Ignore other event types
        break;
    }

    return new Response("Webhook received", { status: 200 });
  } catch (err) {
    console.error("DB sync failed:", err);
    // Return 500 so Clerk retries via Svix
    return new Response("Internal error", { status: 500 });
  }
}
