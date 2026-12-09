import {afterAll,beforeAll,beforeEach,describe,it,expect} from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import {app,databaseReadiness} from "./app.js";
import {canTransitionMilestone,canTransitionQualityEvent,consumeAuthAttempt} from "./operations.js";

describe("TrialFlow API foundation",()=>{
  it("exposes liveness",async()=>{const r=await request(app).get("/health/live");expect(r.status).toBe(200);expect(r.body).toEqual({status:"ok"});});
  it("maps every MongoDB connection state to an explicit readiness response",()=>{
    expect(databaseReadiness(0)).toEqual({httpStatus:503,body:{status:"not-ready",database:"disconnected"}});
    expect(databaseReadiness(1)).toEqual({httpStatus:200,body:{status:"ready",database:"connected"}});
    expect(databaseReadiness(2)).toEqual({httpStatus:503,body:{status:"not-ready",database:"connecting"}});
    expect(databaseReadiness(3)).toEqual({httpStatus:503,body:{status:"not-ready",database:"disconnecting"}});
  });
  it("returns readiness with a non-success HTTP status until MongoDB is connected",async()=>{
    const r=await request(app).get("/health/ready");
    const expected=databaseReadiness(mongoose.connection.readyState);
    expect(r.status).toBe(expected.httpStatus);
    expect(r.body).toEqual(expected.body);
  });
  it("returns stable not found",async()=>{const r=await request(app).get("/missing");expect(r.status).toBe(404);expect(r.body.error.code).toBe("NOT_FOUND");});
  it("lists only implemented capabilities and no undeclared integrations",async()=>{const r=await request(app).get("/api/v1/platform");expect(r.status).toBe(200);expect(r.body.capabilities).toContain("quality-deviation-capa");expect(r.body.integrations).toEqual([]);});
});

describe("TrialFlow milestone oversight",()=>{
  it("allows only valid milestone state transitions",()=>{expect(canTransitionMilestone("planned","in_progress")).toBe(true);expect(canTransitionMilestone("planned","blocked")).toBe(true);expect(canTransitionMilestone("in_progress","completed")).toBe(true);expect(canTransitionMilestone("blocked","in_progress")).toBe(true);expect(canTransitionMilestone("completed","planned")).toBe(false);expect(canTransitionMilestone("cancelled","in_progress")).toBe(false);});
});

describe("TrialFlow quality deviation and CAPA workflow",()=>{
  it("allows only valid quality event transitions",()=>{expect(canTransitionQualityEvent("open","void")).toBe(true);expect(canTransitionQualityEvent("triaged","action_in_progress")).toBe(true);expect(canTransitionQualityEvent("triaged","void")).toBe(true);expect(canTransitionQualityEvent("action_in_progress","verified_closed")).toBe(true);expect(canTransitionQualityEvent("verified_closed","open")).toBe(false);expect(canTransitionQualityEvent("open","verified_closed")).toBe(false);});
});

describe("TrialFlow protected API access control",()=>{
  it.each([
    ["GET","/api/v1/auth/me"],
    ["GET","/api/v1/studies"],["POST","/api/v1/studies"],
    ["GET","/api/v1/sites"],["POST","/api/v1/sites"],
    ["GET","/api/v1/protocols"],["POST","/api/v1/protocols"],
    ["GET","/api/v1/visits"],["POST","/api/v1/visits"],
    ["GET","/api/v1/milestones"],["POST","/api/v1/milestones"],["PATCH","/api/v1/milestones/000000000000000000000001/status"],
    ["GET","/api/v1/analytics/overview"],
    ["GET","/api/v1/quality-events"],["POST","/api/v1/quality-events"],
    ["PATCH","/api/v1/quality-events/000000000000000000000001/triage"],["PATCH","/api/v1/quality-events/000000000000000000000001/status"],
    ["GET","/api/v1/audit"]
  ])("rejects unauthenticated %s %s",async(method,path)=>{
    const r=await request(app)[method.toLowerCase() as "get"|"post"|"patch"](path).send({});
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe("UNAUTHORIZED");
  });
  it("rejects malformed bearer tokens",async()=>{
    const r=await request(app).get("/api/v1/studies").set("Authorization","Bearer invalid-token");
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe("UNAUTHORIZED");
  });
  it.each(["a.b.c", "a=.b", "eyJzdWIiOiJ1Iiwib3JnIjoibyIsInJvbGUiOiJvd25lciIsImVtYWlsIjoiYSIsImV4cCI6OTk5OTk5OTk5OTk5OX0=.invalid"])("rejects non-canonical or extra-segment tokens",async(token)=>{
    const r=await request(app).get("/api/v1/studies").set("Authorization",`Bearer ${token}`);
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe("UNAUTHORIZED");
  });
  it("validates registration input before attempting database writes",async()=>{
    const r=await request(app).post("/api/v1/auth/register").send({email:"not-an-email",password:"short",organizationName:"x"});
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("VALIDATION_ERROR");
  });
});


describe("TrialFlow authentication throttling",()=>{
  it("allows five attempts per endpoint/source in a fixed 15-minute window and rejects the sixth",()=>{
    const key="auth-rate-limit-regression-case";
    const attempts=Array.from({length:6},()=>consumeAuthAttempt(key,1_000));
    expect(attempts.slice(0,5).every(result=>result.allowed)).toBe(true);
    expect(attempts[5]).toEqual({allowed:false,retryAfterSeconds:900});
  });
  it("resets an authentication bucket when its window expires",()=>{
    const key="auth-rate-limit-window-reset-case";
    for(let i=0;i<5;i++) expect(consumeAuthAttempt(key,2_000).allowed).toBe(true);
    expect(consumeAuthAttempt(key,2_000).allowed).toBe(false);
    expect(consumeAuthAttempt(key,902_000).allowed).toBe(true);
  });
});


const mongoUri = process.env.MONGODB_URI;
const mongoIntegration = mongoUri ? describe : describe.skip;

mongoIntegration("TrialFlow live authorization integration", () => {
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

  it("uses the current database role instead of a stale JWT role and rejects deleted accounts", async () => {
    const registration = await request(app).post("/api/v1/auth/register").send({
      email: `role-change-${Date.now()}@example.test`,
      password: "TrialFlow-Integration-Password-42!",
      organizationName: "TrialFlow Integration",
    });
    expect(registration.status).toBe(201);
    const token = registration.body.accessToken as string;
    const userId = registration.body.user.id as string;
    const accounts = mongoose.model("Account");

    await accounts.updateOne({ _id: userId }, { $set: { role: "read_only" } });
    const forbiddenWrite = await request(app)
      .post("/api/v1/studies")
      .set("Authorization", `Bearer ${token}`)
      .send({ code: "ROLE-01", title: "Role change test", phase: "II" });
    expect(forbiddenWrite.status).toBe(403);
    expect(forbiddenWrite.body.error.code).toBe("FORBIDDEN");

    const profile = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(profile.status).toBe(200);
    expect(profile.body.user.role).toBe("read_only");

    await accounts.deleteOne({ _id: userId });
    const revoked = await request(app)
      .get("/api/v1/studies")
      .set("Authorization", `Bearer ${token}`);
    expect(revoked.status).toBe(401);
    expect(revoked.body.error.code).toBe("UNAUTHORIZED");
  });
});
