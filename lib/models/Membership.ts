import mongoose, { Schema, Model, InferSchemaType } from "mongoose";

const membershipSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    clerkUserId: { type: String, required: true, index: true },
    role: { type: String, enum: ["owner", "admin", "member"], required: true },
    email: { type: String, required: true },
    firstName: { type: String, default: "" },
    lastName: { type: String, default: "" },
  },
  { timestamps: true },
);

membershipSchema.index({ workspaceId: 1, clerkUserId: 1 }, { unique: true });

export type MembershipDoc = InferSchemaType<typeof membershipSchema>;

const Membership: Model<MembershipDoc> =
  (mongoose.models.Membership as Model<MembershipDoc>) ||
  mongoose.model<MembershipDoc>("Membership", membershipSchema);

export default Membership;
