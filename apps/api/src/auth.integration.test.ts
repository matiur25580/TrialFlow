import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import { app } from "./app.js";

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) throw new Error("MONGODB_URI is required for TrialFlow security integration tests");

describe("TrialFlow current-account authorization integration", () => {
  beforeAll(async () => {
    await mongoose.connect(mongoUri);
  });

  beforeEach(async () => {
    await mongoose.connection.dropDatabase();
    await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).createIndexes()));
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  async function register(label: string) {
    const response = await request(app).post("/api/v1/auth/register").send({
      email: `${label.toLowerCase()}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
      password: "TrialFlow-Integration-Password-42!",
      organizationName: `TrialFlow ${label}`,
    });
    expect(response.status).toBe(201);
    return response.body as {
      accessToken: string;
      user: { id: string; role: string };
    };
  }

  it("isolates organizations and immediately applies role changes to existing tokens", async () => {
    const tenantA = await register("TenantA");
    const tenantB = await register("TenantB");

    const created = await request(app)
      .post("/api/v1/studies")
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({ code: "STUDY-A1", title: "Tenant A study", phase: "II", description: "Synthetic test fixture" });
    expect(created.status, JSON.stringify(created.body)).toBe(201);

    const tenantBStudies = await request(app)
      .get("/api/v1/studies")
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(tenantBStudies.status).toBe(200);
    expect(tenantBStudies.body.total).toBe(0);

    await mongoose.model("Account").updateOne(
      { _id: new mongoose.Types.ObjectId(tenantA.user.id) },
      { $set: { role: "read_only" } },
    );

    const deniedWrite = await request(app)
      .post("/api/v1/studies")
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({ code: "STUDY-A2", title: "Must be denied", phase: "I" });
    expect(deniedWrite.status).toBe(403);
    expect(deniedWrite.body.error.code).toBe("FORBIDDEN");

    const currentProfile = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${tenantA.accessToken}`);
    expect(currentProfile.status).toBe(200);
    expect(currentProfile.body.user.role).toBe("read_only");
  });

  it("invalidates existing access tokens when the account is deleted", async () => {
    const tenant = await register("DeletedAccount");
    await mongoose.model("Account").deleteOne({ _id: new mongoose.Types.ObjectId(tenant.user.id) });

    const response = await request(app)
      .get("/api/v1/studies")
      .set("Authorization", `Bearer ${tenant.accessToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });
});
