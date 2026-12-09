import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import { app } from "./app.js";

const mongoUri = process.env.MONGODB_URI;
const integration = mongoUri ? describe : describe.skip;

integration("TrialFlow current-account authorization", () => {
  beforeAll(async () => {
    await mongoose.connect(mongoUri!);
  });

  beforeEach(async () => {
    await mongoose.connection.dropDatabase();
    await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).createIndexes()));
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  async function register() {
    const response = await request(app).post("/api/v1/auth/register").send({
      email: `trialflow-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
      password: "TrialFlow-Integration-Password-42!",
      organizationName: "TrialFlow Integration",
    });
    expect(response.status).toBe(201);
    return response.body as { accessToken: string; user: { id: string; role: string } };
  }

  it("enforces role demotions immediately for previously issued access tokens", async () => {
    const session = await register();
    const accounts = mongoose.model("Account");
    await accounts.updateOne({ _id: new mongoose.Types.ObjectId(session.user.id) }, { $set: { role: "read_only" } });

    const write = await request(app)
      .post("/api/v1/studies")
      .set("Authorization", `Bearer ${session.accessToken}`)
      .send({ code: "ROLE-01", title: "Role regression study", phase: "I" });

    expect(write.status).toBe(403);
    expect(write.body.error.code).toBe("FORBIDDEN");
  });

  it("revokes protected API access immediately after account deletion", async () => {
    const session = await register();
    await mongoose.model("Account").deleteOne({ _id: new mongoose.Types.ObjectId(session.user.id) });

    const response = await request(app)
      .get("/api/v1/studies")
      .set("Authorization", `Bearer ${session.accessToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });
});
