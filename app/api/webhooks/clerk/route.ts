// app/api/webhooks/clerk/route.ts
import { Webhook } from "svix";
import { headers } from "next/headers";
import { WebhookEvent } from "@clerk/nextjs/server";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/lib/models/User";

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
      case "user.created":
      case "user.updated": {
        const { id, email_addresses, first_name, last_name } = evt.data;

        const primaryEmail =
          email_addresses.find(
            (e) => e.id === evt.data.primary_email_address_id,
          )?.email_address ?? email_addresses[0]?.email_address;

        if (!primaryEmail) {
          console.warn(`No email found for user ${id}, skipping.`);
          return new Response("No email", { status: 200 });
        }

        // Upsert handles both create+update and duplicate webhook deliveries
        // (Svix uses at-least-once delivery, so the same event can arrive twice)
        await User.findOneAndUpdate(
          { clerkId: id },
          {
            clerkId: id,
            email: primaryEmail,
            firstName: first_name ?? "",
            lastName: last_name ?? "",
          },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );

        console.log(`User ${id} synced (${evt.type})`);
        break;
      }

      case "user.deleted": {
        const { id } = evt.data;
        if (id) {
          await User.deleteOne({ clerkId: id });
          console.log(`User ${id} deleted`);
        }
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
