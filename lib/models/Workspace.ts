import mongoose, { Schema, Model, InferSchemaType } from "mongoose";

const workspaceSchema = new Schema(
  {
    name: { type: String, required: true },
    plan: { type: String, enum: ["trial", "solo", "team"], default: "trial" },
    trialEndsAt: { type: Date },
    stripeCustomerId: { type: String, index: true },
    stripeSubscriptionId: { type: String },
    prospectCap: { type: Number, default: 500 },
    seatCap: { type: Number, default: 1 },
  },
  { timestamps: true },
);

export type WorkspaceDoc = InferSchemaType<typeof workspaceSchema>;

const Workspace: Model<WorkspaceDoc> =
  (mongoose.models.Workspace as Model<WorkspaceDoc>) ||
  mongoose.model<WorkspaceDoc>("Workspace", workspaceSchema);

export default Workspace;
