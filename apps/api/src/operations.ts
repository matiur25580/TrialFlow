import { Router, type Request, type Response, type NextFunction } from "express";
import mongoose, { Schema } from "mongoose";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "./config.js";

const roles = ["owner", "study_manager", "site_coordinator", "read_only"] as const;
type Role = typeof roles[number];
const Account = mongoose.models.Account ?? mongoose.model("Account", new Schema({
  email: { type: String, required: true, lowercase: true, unique: true, trim: true },
  passwordHash: { type: String, required: true },
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  organizationName: { type: String, required: true },
  role: { type: String, enum: roles, default: "owner" },
}, { timestamps: true }));
const Study = mongoose.models.Study ?? mongoose.model("Study", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  code: { type: String, required: true, uppercase: true, trim: true },
  title: { type: String, required: true, trim: true },
  phase: { type: String, enum: ["early", "I", "II", "III", "IV", "observational"], required: true },
  status: { type: String, enum: ["planning", "active", "paused", "closed"], default: "planning" },
  description: { type: String, maxlength: 2000, default: "" },
}, { timestamps: true }));
Study.schema.index({ organizationId: 1, code: 1 }, { unique: true });
const Site = mongoose.models.StudySite ?? mongoose.model("StudySite", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  studyId: { type: Schema.Types.ObjectId, required: true, index: true },
  code: { type: String, required: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  country: { type: String, required: true },
  status: { type: String, enum: ["setup", "ready", "active", "suspended", "closed"], default: "setup" },
}, { timestamps: true }));
Site.schema.index({ organizationId: 1, studyId: 1, code: 1 }, { unique: true });
const Protocol = mongoose.models.ProtocolVersion ?? mongoose.model("ProtocolVersion", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  studyId: { type: Schema.Types.ObjectId, required: true, index: true },
  version: { type: String, required: true },
  effectiveDate: { type: Date, required: true },
  summary: { type: String, maxlength: 2000, default: "" },
  status: { type: String, enum: ["draft", "approved", "superseded"], default: "draft" },
}, { timestamps: true }));
Protocol.schema.index({ organizationId: 1, studyId: 1, version: 1 }, { unique: true });
const Visit = mongoose.models.StudyVisit ?? mongoose.model("StudyVisit", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  studyId: { type: Schema.Types.ObjectId, required: true, index: true },
  siteId: { type: Schema.Types.ObjectId, required: true, index: true },
  pseudonym: { type: String, required: true, trim: true, uppercase: true },
  visitLabel: { type: String, required: true, trim: true },
  scheduledAt: { type: Date, required: true },
  status: { type: String, enum: ["planned", "confirmed", "completed", "cancelled", "missed"], default: "planned" },
}, { timestamps: true }));
Visit.schema.index({ organizationId: 1, studyId: 1, pseudonym: 1, visitLabel: 1 }, { unique: true });

const StudyMilestone = mongoose.models.StudyMilestone ?? mongoose.model("StudyMilestone", new Schema({
  organizationId:{type:Schema.Types.ObjectId,required:true,index:true},
  studyId:{type:Schema.Types.ObjectId,required:true,index:true},
  siteId:{type:Schema.Types.ObjectId,index:true},
  code:{type:String,required:true,uppercase:true,trim:true,maxlength:32},
  title:{type:String,required:true,trim:true,maxlength:180},
  category:{type:String,enum:["startup","ethics","site_activation","recruitment","monitoring","data_review","closeout","other"],required:true},
  plannedAt:{type:Date,required:true},
  actualAt:Date,
  status:{type:String,enum:["planned","in_progress","blocked","completed","cancelled"],default:"planned"},
  ownerRole:{type:String,enum:roles,default:"study_manager"},
  notes:{type:String,maxlength:1000,default:""},
  createdBy:{type:Schema.Types.ObjectId,required:true},
  updatedBy:{type:Schema.Types.ObjectId,required:true}
},{timestamps:true,versionKey:false}));
StudyMilestone.schema.index({organizationId:1,studyId:1,siteId:1,code:1},{unique:true});
StudyMilestone.schema.index({organizationId:1,status:1,plannedAt:1});

const QualityEvent = mongoose.models.StudyQualityEvent ?? mongoose.model("StudyQualityEvent", new Schema({
  organizationId:{type:Schema.Types.ObjectId,required:true,index:true},
  studyId:{type:Schema.Types.ObjectId,required:true,index:true},
  siteId:{type:Schema.Types.ObjectId,index:true},
  eventCode:{type:String,required:true,uppercase:true,trim:true,maxlength:40},
  category:{type:String,enum:["protocol_deviation","process_deviation","documentation_issue","data_quality","site_readiness","safety_escalation","other"],required:true},
  severity:{type:String,enum:["low","medium","high","critical"],default:"medium"},
  description:{type:String,required:true,maxlength:2000},
  impactAssessment:{type:String,maxlength:1500,default:""},
  reportedAt:{type:Date,required:true,default:Date.now},
  status:{type:String,enum:["open","triaged","action_in_progress","verified_closed","void"],default:"open"},
  ownerRole:{type:String,enum:["owner","study_manager","site_coordinator"]},
  dueAt:Date,
  correctiveAction:{type:String,maxlength:1500},
  preventiveAction:{type:String,maxlength:1500},
  resolutionNotes:{type:String,maxlength:1500},
  verifiedAt:Date,
  verifiedBy:{type:Schema.Types.ObjectId}
},{timestamps:true,versionKey:false}));
QualityEvent.schema.index({organizationId:1,eventCode:1},{unique:true});
QualityEvent.schema.index({organizationId:1,studyId:1,status:1,severity:1});
QualityEvent.schema.index({organizationId:1,dueAt:1,status:1});
const Audit = mongoose.models.AuditEvent ?? mongoose.model("AuditEvent", new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, index: true },
  actorId: { type: Schema.Types.ObjectId, required: true },
  action: { type: String, required: true },
  resourceType: { type: String, required: true },
  resourceId: { type: String, required: true },
  occurredAt: { type: Date, default: Date.now },
}, { timestamps: false, versionKey: false }));

const tokenSecret = process.env.AUTH_TOKEN_SECRET ?? (env.NODE_ENV === "production" ? "" : "local-development-secret-change-before-deploy");
function tokenFor(account: { _id: unknown; organizationId: unknown; role: Role; email: string }) {
  if (tokenSecret.length < 32) throw new Error("AUTH_TOKEN_SECRET must contain at least 32 characters");
  const payload = Buffer.from(JSON.stringify({ sub: String(account._id), org: String(account.organizationId), role: account.role, email: account.email, exp: Date.now() + 30 * 60_000 })).toString("base64url");
  return payload + "." + createHmac("sha256", tokenSecret).update(payload).digest("base64url");
}
type Principal = { sub: string; org: string; role: Role; email: string; exp: number };
declare global { namespace Express { interface Request { principal?: Principal } } }
async function authenticate(req: Request, res: Response, next: NextFunction) {
  const token = req.header("authorization")?.replace(/^Bearer\\s+/i, "");
  if (!token || !tokenSecret) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "A valid access token is required" } });
  const parts = token.split(".");
  if (parts.length !== 2) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid access token" } });
  const [payload, signature] = parts;
  if (!payload || !signature || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(signature)) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid access token" } });
  const payloadBytes = Buffer.from(payload, "base64url");
  const actual = Buffer.from(signature, "base64url");
  if (payloadBytes.toString("base64url") !== payload || actual.toString("base64url") !== signature) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid access token" } });
  const expected = createHmac("sha256", tokenSecret).update(payload).digest();
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid access token" } });
  try {
    const claims = JSON.parse(payloadBytes.toString("utf8")) as Partial<Principal>;
    if (typeof claims.sub !== "string" || !claims.sub || typeof claims.org !== "string" || !claims.org || typeof claims.email !== "string" || !claims.email || typeof claims.role !== "string" || !roles.includes(claims.role as Role) || typeof claims.exp !== "number" || !Number.isFinite(claims.exp) || claims.exp <= Date.now()) throw new Error("expired or malformed");

    // The signed role/email are snapshots. Resolve the current account on every request
    // so role changes, account deletion and organization reassignment take effect immediately.
    const account = await Account.findOne({ _id: claims.sub, organizationId: claims.org }).select("email organizationId role").lean();
    if (!account) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Account or organization access is no longer active" } });
    if (!roles.includes(account.role as Role)) return res.status(403).json({ error: { code: "FORBIDDEN", message: "Account role is not permitted" } });
    req.principal = {
      sub: String(account._id),
      org: String(account.organizationId),
      role: account.role as Role,
      email: String(account.email),
      exp: claims.exp,
    };
    return next();
  } catch (error) {
    if (error instanceof Error && error.message === "expired or malformed") return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Expired or invalid access token" } });
    return next(error);
  }
}
function allow(...permitted: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.principal || !permitted.includes(req.principal.role)) return res.status(403).json({ error: { code: "FORBIDDEN", message: "Your role cannot perform this action" } });
    next();
  };
}
const router = Router();

type AuthAttemptBucket = { count: number; resetAt: number };
const authAttemptBuckets = new Map<string, AuthAttemptBucket>();
const AUTH_ATTEMPT_WINDOW_MS = 15 * 60_000;
const AUTH_ATTEMPT_LIMIT = 5;
const AUTH_ATTEMPT_MAX_KEYS = 10_000;

/**
 * Fixed-window, per-process authentication throttle.
 * Keys must not contain credentials or other user-submitted secrets.
 */
export function consumeAuthAttempt(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
  const bucket = authAttemptBuckets.get(key);
  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= AUTH_ATTEMPT_LIMIT) {
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
    }
    bucket.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket) authAttemptBuckets.delete(key);
  if (authAttemptBuckets.size >= AUTH_ATTEMPT_MAX_KEYS) {
    for (const [candidate, value] of authAttemptBuckets) {
      if (value.resetAt <= now) authAttemptBuckets.delete(candidate);
    }
    // Fail closed rather than allowing unbounded memory growth from spoofed source addresses.
    if (authAttemptBuckets.size >= AUTH_ATTEMPT_MAX_KEYS) {
      return { allowed: false, retryAfterSeconds: 60 };
    }
  }

  authAttemptBuckets.set(key, { count: 1, resetAt: now + AUTH_ATTEMPT_WINDOW_MS });
  return { allowed: true, retryAfterSeconds: 0 };
}

function authRateLimit(scope: "register" | "login") {
  return (req: Request, res: Response, next: NextFunction) => {
    // Express proxy trust is not enabled; req.ip therefore does not trust arbitrary X-Forwarded-For headers.
    const source = req.ip || req.socket.remoteAddress || "unknown";
    const result = consumeAuthAttempt(`${scope}:${source}`);
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfterSeconds));
      return res.status(429).json({ error: { code: "RATE_LIMITED", message: "Too many authentication attempts. Try again later." } });
    }
    return next();
  };
}
const registerSchema = z.object({ email: z.string().email().max(254), password: z.string().min(12).max(128), organizationName: z.string().trim().min(2).max(120) });
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1).max(128) });
const studySchema = z.object({ code: z.string().trim().min(2).max(24).regex(/^[a-zA-Z0-9-]+$/), title: z.string().trim().min(3).max(180), phase: z.enum(["early", "I", "II", "III", "IV", "observational"]), description: z.string().max(2000).optional() });
const siteSchema = z.object({ studyId: z.string().min(1), code: z.string().trim().min(2).max(24), name: z.string().trim().min(2).max(160), country: z.string().trim().min(2).max(80) });
const protocolSchema = z.object({ studyId: z.string().min(1), version: z.string().trim().min(1).max(32), effectiveDate: z.coerce.date(), summary: z.string().max(2000).optional() });
const visitSchema = z.object({ studyId: z.string().min(1), siteId: z.string().min(1), pseudonym: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_-]+$/), visitLabel: z.string().trim().min(2).max(80), scheduledAt: z.coerce.date() });
function parse<T>(schema: z.ZodType<T>, body: unknown, res: Response): T | undefined {
  const result = schema.safeParse(body);
  if (!result.success) { res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Request validation failed", details: result.error.issues.map(i => ({ path: i.path.join("."), message: i.message })) } }); return undefined; }
  return result.data;
}
async function audit(req: Request, action: string, resourceType: string, resourceId: string) {
  const p = req.principal!;
  await Audit.create({ organizationId: p.org, actorId: p.sub, action, resourceType, resourceId });
}
router.post("/auth/register", authRateLimit("register"), async (req, res, next) => {
  try {
    const data = parse(registerSchema, req.body, res); if (!data) return;
    if (await Account.exists({ email: data.email.toLowerCase() })) return res.status(409).json({ error: { code: "EMAIL_EXISTS", message: "An account already exists for this email" } });
    const organizationId = new mongoose.Types.ObjectId();
    const salt = randomBytes(16).toString("hex");
    const passwordHash = salt + ":" + scryptSync(data.password, salt, 64).toString("hex");
    const account = await Account.create({ email: data.email, passwordHash, organizationId, organizationName: data.organizationName, role: "owner" });
    return res.status(201).json({ accessToken: tokenFor(account), user: { id: String(account._id), email: account.email, organizationName: account.organizationName, role: account.role } });
  } catch (e) { next(e); }
});
router.post("/auth/login", authRateLimit("login"), async (req, res, next) => {
  try {
    const data = parse(loginSchema, req.body, res); if (!data) return;
    const account = await Account.findOne({ email: data.email.toLowerCase() });
    if (!account) return res.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect" } });
    const [salt, stored] = account.passwordHash.split(":");
    const actual = scryptSync(data.password, salt, 64);
    const expected = Buffer.from(stored, "hex");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect" } });
    return res.json({ accessToken: tokenFor(account), user: { id: String(account._id), email: account.email, organizationName: account.organizationName, role: account.role } });
  } catch (e) { next(e); }
});
router.use(authenticate);
router.get("/auth/me", async (req, res, next) => {
  try { const account = await Account.findOne({ _id: req.principal!.sub, organizationId: req.principal!.org }).select("email organizationName role"); if (!account) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Account no longer exists" } }); return res.json({ user: account }); } catch (e) { next(e); }
});
router.get("/studies", async (req, res, next) => {
  try { const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20)); const filter: Record<string, unknown> = { organizationId: req.principal!.org }; if (req.query.status) filter.status = req.query.status; const [items,total] = await Promise.all([Study.find(filter).sort({ updatedAt: -1 }).skip((page-1)*limit).limit(limit).lean(),Study.countDocuments(filter)]); return res.json({ items, page, limit, total, pages: Math.ceil(total/limit) }); } catch (e) { next(e); }
});
router.post("/studies", allow("owner","study_manager"), async (req,res,next) => {
  try { const data=parse(studySchema,req.body,res); if(!data)return; const item=await Study.create({ ...data, organizationId:req.principal!.org }); await audit(req,"study.created","study",String(item._id)); return res.status(201).json({item}); } catch(e){next(e);}
});
router.get("/sites", async(req,res,next)=>{try{const filter:Record<string,unknown>={organizationId:req.principal!.org};if(req.query.studyId)filter.studyId=req.query.studyId;const items=await Site.find(filter).sort({name:1}).limit(200).lean();return res.json({items});}catch(e){next(e);}});
router.post("/sites",allow("owner","study_manager","site_coordinator"),async(req,res,next)=>{try{const data=parse(siteSchema,req.body,res);if(!data)return;if(!mongoose.isValidObjectId(data.studyId)||!await Study.exists({_id:data.studyId,organizationId:req.principal!.org}))return res.status(404).json({error:{code:"STUDY_NOT_FOUND",message:"Study not found in this organization"}});const item=await Site.create({...data,organizationId:req.principal!.org});await audit(req,"site.created","site",String(item._id));return res.status(201).json({item});}catch(e){next(e);}});
router.get("/protocols",async(req,res,next)=>{try{const filter:Record<string,unknown>={organizationId:req.principal!.org};if(req.query.studyId)filter.studyId=req.query.studyId;const items=await Protocol.find(filter).sort({effectiveDate:-1}).limit(200).lean();return res.json({items});}catch(e){next(e);}});
router.post("/protocols",allow("owner","study_manager"),async(req,res,next)=>{try{const data=parse(protocolSchema,req.body,res);if(!data)return;if(!mongoose.isValidObjectId(data.studyId)||!await Study.exists({_id:data.studyId,organizationId:req.principal!.org}))return res.status(404).json({error:{code:"STUDY_NOT_FOUND",message:"Study not found in this organization"}});const item=await Protocol.create({...data,organizationId:req.principal!.org});await audit(req,"protocol.version.created","protocol",String(item._id));return res.status(201).json({item});}catch(e){next(e);}});
router.get("/visits",async(req,res,next)=>{try{const filter:Record<string,unknown>={organizationId:req.principal!.org};if(req.query.studyId)filter.studyId=req.query.studyId;if(req.query.status)filter.status=req.query.status;const items=await Visit.find(filter).sort({scheduledAt:1}).limit(200).lean();return res.json({items});}catch(e){next(e);}});
router.post("/visits",allow("owner","study_manager","site_coordinator"),async(req,res,next)=>{try{const data=parse(visitSchema,req.body,res);if(!data)return;if(!mongoose.isValidObjectId(data.studyId)||!mongoose.isValidObjectId(data.siteId))return res.status(400).json({error:{code:"INVALID_REFERENCE",message:"Study and site identifiers must be valid"}});const [study,site]=await Promise.all([Study.exists({_id:data.studyId,organizationId:req.principal!.org}),Site.exists({_id:data.siteId,studyId:data.studyId,organizationId:req.principal!.org})]);if(!study||!site)return res.status(404).json({error:{code:"REFERENCE_NOT_FOUND",message:"Study or site not found in this organization"}});const item=await Visit.create({...data,organizationId:req.principal!.org});await audit(req,"visit.scheduled","visit",String(item._id));return res.status(201).json({item});}catch(e){next(e);}});

const milestoneSchema=z.object({studyId:z.string().min(1),siteId:z.string().optional(),code:z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),title:z.string().trim().min(3).max(180),category:z.enum(["startup","ethics","site_activation","recruitment","monitoring","data_review","closeout","other"]),plannedAt:z.coerce.date(),ownerRole:z.enum(roles).default("study_manager"),notes:z.string().max(1000).optional()});
export function canTransitionMilestone(from:string,to:string){return(from==="planned"&&(to==="in_progress"||to==="blocked"||to==="cancelled"))||(from==="in_progress"&&(to==="blocked"||to==="completed"||to==="cancelled"))||(from==="blocked"&&(to==="in_progress"||to==="cancelled"));}
router.get("/milestones",async(req,res,next)=>{try{const filter:Record<string,unknown>={organizationId:req.principal!.org};for(const key of ["studyId","siteId"] as const)if(req.query[key]){if(!mongoose.isValidObjectId(String(req.query[key])))return res.status(400).json({error:{code:"INVALID_ID",message:"Invalid "+key}});filter[key]=String(req.query[key]);}if(["planned","in_progress","blocked","completed","cancelled"].includes(String(req.query.status)))filter.status=String(req.query.status);const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||50)),[items,total]=await Promise.all([StudyMilestone.find(filter).sort({plannedAt:1}).skip((page-1)*limit).limit(limit).lean(),StudyMilestone.countDocuments(filter)]);return res.json({items,page,limit,total,pages:Math.ceil(total/limit)});}catch(e){next(e);}});
router.post("/milestones",allow("owner","study_manager","site_coordinator"),async(req,res,next)=>{try{const data=parse(milestoneSchema,req.body,res);if(!data)return;if(!mongoose.isValidObjectId(data.studyId))return res.status(400).json({error:{code:"INVALID_STUDY_ID",message:"Study identifier is invalid"}});const study=await Study.findOne({_id:data.studyId,organizationId:req.principal!.org});if(!study)return res.status(404).json({error:{code:"STUDY_NOT_FOUND",message:"Study not found in this organization"}});if(data.siteId){if(!mongoose.isValidObjectId(data.siteId)||!await Site.exists({_id:data.siteId,studyId:study._id,organizationId:req.principal!.org}))return res.status(404).json({error:{code:"SITE_NOT_FOUND",message:"Site not found under this study"}});}const item=await StudyMilestone.create({...data,organizationId:req.principal!.org,createdBy:req.principal!.sub,updatedBy:req.principal!.sub});await audit(req,"milestone.created","study_milestone",String(item._id));return res.status(201).json({item});}catch(e){next(e);}});
router.patch("/milestones/:id/status",allow("owner","study_manager","site_coordinator"),async(req,res,next)=>{try{if(!mongoose.isValidObjectId(String(req.params.id)))return res.status(400).json({error:{code:"INVALID_ID",message:"Milestone identifier is invalid"}});const data=parse(z.object({status:z.enum(["in_progress","blocked","completed","cancelled"]),actualAt:z.coerce.date().optional(),notes:z.string().max(1000).optional()}),req.body,res);if(!data)return;const item=await StudyMilestone.findOne({_id:req.params.id,organizationId:req.principal!.org});if(!item)return res.status(404).json({error:{code:"MILESTONE_NOT_FOUND",message:"Milestone not found"}});if(!canTransitionMilestone(item.status,data.status))return res.status(409).json({error:{code:"INVALID_TRANSITION",message:"Milestone status transition is not allowed"}});if(["blocked","completed","cancelled"].includes(data.status)&&!data.notes?.trim())return res.status(422).json({error:{code:"MILESTONE_NOTES_REQUIRED",message:"A note is required for this milestone transition"}});const updated=await StudyMilestone.findOneAndUpdate({_id:item._id,organizationId:req.principal!.org,status:item.status},{$set:{status:data.status,...(data.status==="completed"?{actualAt:data.actualAt??new Date()}:{...(data.actualAt?{actualAt:data.actualAt}:{})}),...(data.notes?{notes:data.notes}:{}),updatedBy:req.principal!.sub}},{new:true,runValidators:true});if(!updated)return res.status(409).json({error:{code:"MILESTONE_STATE_CHANGED",message:"Milestone state changed; reload and retry"}});await audit(req,"milestone."+data.status,"study_milestone",String(item._id));return res.json({item:updated});}catch(e){next(e);}});
router.get("/analytics/overview",async(req,res,next)=>{try{const org=req.principal!.org,filter:Record<string,unknown>={organizationId:org};if(req.query.studyId){if(!mongoose.isValidObjectId(String(req.query.studyId)))return res.status(400).json({error:{code:"INVALID_ID",message:"Invalid study id"}});if(!await Study.exists({_id:String(req.query.studyId),organizationId:org}))return res.status(404).json({error:{code:"STUDY_NOT_FOUND",message:"Study not found"}});filter.studyId=String(req.query.studyId);}const now=new Date(),[studies,activeStudies,sites,activeSites,protocols,visitGroups,milestoneGroups,overdueMilestones]=await Promise.all([Study.countDocuments(req.query.studyId?{organizationId:org,_id:req.query.studyId}:{organizationId:org}),Study.countDocuments({...filter,status:"active"}),Site.countDocuments(filter),Site.countDocuments({...filter,status:{$in:["ready","active"]}}),Protocol.countDocuments(filter),Visit.aggregate([{$match:filter},{$group:{_id:"$status",count:{$sum:1}}}]),StudyMilestone.aggregate([{$match:filter},{$group:{_id:"$status",count:{$sum:1}}}]),StudyMilestone.countDocuments({...filter,status:{$in:["planned","in_progress","blocked"]},plannedAt:{$lt:now}})]);return res.json({summary:{studies,activeStudies,sites,readyOrActiveSites:activeSites,protocolVersions:protocols,scheduledVisitRecords:visitGroups.reduce((n:number,x:any)=>n+x.count,0),overdueMilestones},visitsByStatus:visitGroups.map((x:any)=>({status:x._id,count:x.count})),milestonesByStatus:milestoneGroups.map((x:any)=>({status:x._id,count:x.count})),interpretation:"Counts describe operational records and pseudonymous visit schedules only; they do not represent participant enrollment, clinical outcomes or regulatory readiness."});}catch(e){next(e);}});


const qualityEventSchema=z.object({studyId:z.string().min(1),siteId:z.string().optional(),eventCode:z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_-]+$/),category:z.enum(["protocol_deviation","process_deviation","documentation_issue","data_quality","site_readiness","safety_escalation","other"]),severity:z.enum(["low","medium","high","critical"]).default("medium"),description:z.string().trim().min(10).max(2000),impactAssessment:z.string().trim().max(1500).optional(),reportedAt:z.coerce.date().default(()=>new Date())}).strict();
const qualityTriageSchema=z.object({severity:z.enum(["low","medium","high","critical"]),ownerRole:z.enum(["owner","study_manager","site_coordinator"]),dueAt:z.coerce.date(),correctiveAction:z.string().trim().min(10).max(1500),preventiveAction:z.string().trim().min(10).max(1500)}).strict();
export function canTransitionQualityEvent(from:string,to:string){return(from==="open"&&to==="void")||(from==="triaged"&&(to==="action_in_progress"||to==="void"))||(from==="action_in_progress"&&to==="verified_closed");}
router.get("/quality-events",async(req,res,next)=>{try{const filter:Record<string,unknown>={organizationId:req.principal!.org};for(const key of ["studyId","siteId"] as const)if(req.query[key]){if(!mongoose.isValidObjectId(String(req.query[key])))return res.status(400).json({error:{code:"INVALID_ID",message:"Invalid "+key}});filter[key]=String(req.query[key]);}if(["open","triaged","action_in_progress","verified_closed","void"].includes(String(req.query.status)))filter.status=String(req.query.status);if(["low","medium","high","critical"].includes(String(req.query.severity)))filter.severity=String(req.query.severity);const items=await QualityEvent.find(filter).sort({dueAt:1,reportedAt:-1}).limit(200).lean();return res.json({items});}catch(e){next(e);}});
router.post("/quality-events",allow("owner","study_manager","site_coordinator"),async(req,res,next)=>{try{const data=parse(qualityEventSchema,req.body,res);if(!data)return;if(!mongoose.isValidObjectId(data.studyId))return res.status(400).json({error:{code:"INVALID_STUDY_ID",message:"Study identifier is invalid"}});const study=await Study.exists({_id:data.studyId,organizationId:req.principal!.org});if(!study)return res.status(404).json({error:{code:"STUDY_NOT_FOUND",message:"Study not found in this organization"}});if(data.siteId&&(!mongoose.isValidObjectId(data.siteId)||!await Site.exists({_id:data.siteId,studyId:data.studyId,organizationId:req.principal!.org})))return res.status(404).json({error:{code:"SITE_NOT_FOUND",message:"Site not found under this study"}});const item=await QualityEvent.create({...data,organizationId:req.principal!.org,reportedAt:data.reportedAt??new Date()});await audit(req,"quality_event.reported","quality_event",String(item._id));return res.status(201).json({item});}catch(e){next(e);}});
router.patch("/quality-events/:id/triage",allow("owner","study_manager","site_coordinator"),async(req,res,next)=>{try{if(!mongoose.isValidObjectId(String(req.params.id)))return res.status(400).json({error:{code:"INVALID_ID",message:"Quality event identifier is invalid"}});const data=parse(qualityTriageSchema,req.body,res);if(!data)return;const item=await QualityEvent.findOneAndUpdate({_id:req.params.id,organizationId:req.principal!.org,status:"open"},{$set:{...data,status:"triaged"}},{new:true,runValidators:true});if(!item)return res.status(409).json({error:{code:"QUALITY_EVENT_NOT_OPEN",message:"Only open quality events can be triaged"}});await audit(req,"quality_event.triaged","quality_event",String(item._id));return res.json({item});}catch(e){next(e);}});
router.patch("/quality-events/:id/status",allow("owner","study_manager","site_coordinator"),async(req,res,next)=>{try{if(!mongoose.isValidObjectId(String(req.params.id)))return res.status(400).json({error:{code:"INVALID_ID",message:"Quality event identifier is invalid"}});const data=parse(z.object({status:z.enum(["action_in_progress","verified_closed","void"]),resolutionNotes:z.string().trim().min(5).max(1500).optional(),reason:z.string().trim().min(5).max(500).optional()}).strict(),req.body,res);if(!data)return;const item=await QualityEvent.findOne({_id:req.params.id,organizationId:req.principal!.org});if(!item)return res.status(404).json({error:{code:"QUALITY_EVENT_NOT_FOUND",message:"Quality event not found"}});if(!canTransitionQualityEvent(item.status,data.status))return res.status(409).json({error:{code:"INVALID_QUALITY_EVENT_TRANSITION",message:"Quality event transition is not allowed"}});if(data.status==="verified_closed"&&req.principal!.role!=="owner"&&req.principal!.role!=="study_manager")return res.status(403).json({error:{code:"VERIFICATION_ROLE_REQUIRED",message:"Only an owner or study manager can verify closure"}});if(data.status==="verified_closed"&&!data.resolutionNotes)return res.status(422).json({error:{code:"RESOLUTION_NOTES_REQUIRED",message:"Resolution notes are required for verified closure"}});if(data.status==="void"&&!data.reason)return res.status(422).json({error:{code:"VOID_REASON_REQUIRED",message:"A reason is required to void a quality event"}});const set:Record<string,unknown>={status:data.status,...(data.resolutionNotes?{resolutionNotes:data.resolutionNotes}:{}),...(data.status==="verified_closed"?{verifiedAt:new Date(),verifiedBy:req.principal!.sub}:{}),...(data.reason?{resolutionNotes:"Voided: "+data.reason}:{})};const updated=await QualityEvent.findOneAndUpdate({_id:item._id,organizationId:req.principal!.org,status:item.status},{$set:set},{new:true,runValidators:true});if(!updated)return res.status(409).json({error:{code:"QUALITY_EVENT_STATE_CHANGED",message:"Quality event state changed; reload and retry"}});await audit(req,"quality_event."+data.status,"quality_event",String(item._id));return res.json({item:updated});}catch(e){next(e);}});

router.get("/audit",allow("owner","study_manager","read_only","site_coordinator"),async(req,res,next)=>{try{const items=await Audit.find({organizationId:req.principal!.org}).sort({occurredAt:-1}).limit(100).lean();return res.json({items});}catch(e){next(e);}});
export const operationsRouter = router;
