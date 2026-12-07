import {describe,it,expect} from "vitest";
import request from "supertest";
import {app} from "./app.js";
import {canTransitionMilestone,canTransitionQualityEvent} from "./operations.js";

describe("TrialFlow API foundation",()=>{
  it("exposes liveness",async()=>{const r=await request(app).get("/health/live");expect(r.status).toBe(200);expect(r.body).toEqual({status:"ok"});});
  it("reports readiness without implying a database connection",async()=>{const r=await request(app).get("/health/ready");expect(r.status).toBe(200);expect(["ready","not-ready"]).toContain(r.body.status);expect(["connected","disconnected"]).toContain(r.body.database);});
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
