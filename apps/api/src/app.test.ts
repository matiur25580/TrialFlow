import {describe,it,expect} from "vitest";
import request from "supertest";
import {app} from "./app.js";
describe("TrialFlow API foundation",()=>{
 it("exposes liveness",async()=>{const r=await request(app).get("/health/live");expect(r.status).toBe(200);expect(r.body).toEqual({status:"ok"});});
 it("returns stable not found",async()=>{const r=await request(app).get("/missing");expect(r.status).toBe(404);expect(r.body.error.code).toBe("NOT_FOUND");});
 it("lists only implemented capabilities",async()=>{const r=await request(app).get("/api/v1/platform");expect(r.body.integrations).toEqual([]);expect(r.body.capabilities).toContain("pseudonymous-visit-scheduling");});
 it("protects organization data endpoints",async()=>{const r=await request(app).get("/api/v1/studies");expect(r.status).toBe(401);expect(r.body.error.code).toBe("UNAUTHORIZED");});
 it("rejects malformed bearer tokens",async()=>{const r=await request(app).get("/api/v1/sites").set("Authorization","Bearer not-a-token");expect(r.status).toBe(401);});
});
