import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { createHmac } from "node:crypto";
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


  it("isolates study records between two organizations", async () => {
    async function createTenant(label: string) {
      const email = `${label.toLowerCase()}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`;
      const account = await mongoose.model("Account").create({
        email,
        passwordHash: "integration-test-only-unused-hash",
        organizationId: new mongoose.Types.ObjectId(),
        organizationName: label,
        role: "owner",
      });
      const secret = process.env.AUTH_TOKEN_SECRET;
      if (!secret) throw new Error("AUTH_TOKEN_SECRET is required for tenant integration tests");
      const payload = Buffer.from(JSON.stringify({ sub: String(account._id), org: String(account.organizationId), role: account.role, email: account.email, exp: Date.now() + 30 * 60_000 })).toString("base64url");
      const signature = createHmac("sha256", secret).update(payload).digest("base64url");
      return `${payload}.${signature}`;
    }
    const tenantAToken = await createTenant("Tenant A");
    const tenantBToken = await createTenant("Tenant B");

    const created = await request(app)
      .post("/api/v1/studies")
      .set("Authorization", `Bearer ${tenantAToken}`)
      .send({ code: "TENANT-SHARED-01", title: "Tenant A synthetic study", phase: "II" });
    expect(created.status).toBe(201);

    const tenantBList = await request(app)
      .get("/api/v1/studies")
      .set("Authorization", `Bearer ${tenantBToken}`);
    expect(tenantBList.status).toBe(200);
    expect(tenantBList.body.total).toBe(0);
    expect(tenantBList.body.items).toHaveLength(0);

    const sameCodeForB = await request(app)
      .post("/api/v1/studies")
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({ code: "TENANT-SHARED-01", title: "Tenant B synthetic study", phase: "I" });
    expect(sameCodeForB.status).toBe(201);

    const tenantAList = await request(app)
      .get("/api/v1/studies")
      .set("Authorization", `Bearer ${tenantA.accessToken}`);
    expect(tenantAList.status).toBe(200);
    expect(tenantAList.body.total).toBe(1);
    expect(tenantAList.body.items[0].title).toBe("Tenant A synthetic study");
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

  it("rejects foreign-tenant study and site references when creating visits and milestones", async () => {
    const tenantA = await register();
    const tenantB = await register();
    const study = await request(app)
      .post("/api/v1/studies")
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({ code: "FOREIGN-REF-01", title: "Tenant A synthetic study", phase: "II" });
    expect(study.status).toBe(201);

    const site = await request(app)
      .post("/api/v1/sites")
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({ studyId: study.body.item._id, code: "SITE-01", name: "Tenant A synthetic site", country: "India" });
    expect(site.status).toBe(201);

    const foreignVisit = await request(app)
      .post("/api/v1/visits")
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({ studyId: study.body.item._id, siteId: site.body.item._id, pseudonym: "SUBJECT-001", visitLabel: "Screening", scheduledAt: new Date(Date.now() + 86_400_000).toISOString() });
    expect(foreignVisit.status).toBe(404);
    expect(foreignVisit.body.error.code).toBe("REFERENCE_NOT_FOUND");

    const foreignMilestone = await request(app)
      .post("/api/v1/milestones")
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({ studyId: study.body.item._id, siteId: site.body.item._id, code: "MILESTONE-01", title: "Foreign site milestone", category: "site_activation", plannedAt: new Date(Date.now() + 86_400_000).toISOString() });
    expect(foreignMilestone.status).toBe(404);
    expect(foreignMilestone.body.error.code).toBe("STUDY_NOT_FOUND");

    const foreignQualityEvent = await request(app)
      .post("/api/v1/quality-events")
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({ studyId: study.body.item._id, siteId: site.body.item._id, eventCode: "QE-FOREIGN-01", category: "documentation_issue", description: "Synthetic cross-tenant reference test", severity: "low" });
    expect(foreignQualityEvent.status).toBe(404);
    expect(foreignQualityEvent.body.error.code).toBe("STUDY_NOT_FOUND");
  });

});
