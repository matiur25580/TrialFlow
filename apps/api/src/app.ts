import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import {env} from "./config.js";
import {logger} from "./logger.js";
import {operationsRouter} from "./operations.js";
export const app=express();

export function databaseReadiness(readyState: number) {
  const database = readyState === 1 ? "connected" : readyState === 2 ? "connecting" : readyState === 3 ? "disconnecting" : "disconnected";
  const ready = readyState === 1;
  return { httpStatus: ready ? 200 : 503, body: { status: ready ? "ready" : "not-ready", database } } as const;
}

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({origin:env.WEB_ORIGIN,credentials:false}));
app.use(express.json({limit:"256kb"}));
app.use((req,res,next)=>{const started=Date.now();res.on("finish",()=>logger.info({method:req.method,path:req.path,statusCode:res.statusCode,durationMs:Date.now()-started},"http request"));next();});
app.get("/health/live",(_req,res)=>res.json({status:"ok"}));
app.get("/health/ready",(_req,res)=>{const readiness=databaseReadiness(mongoose.connection.readyState);res.status(readiness.httpStatus).json(readiness.body);});
app.get("/api/v1/platform",(_req,res)=>res.json({name:"TrialFlow",version:"1.0.0",capabilities:["tenant-authentication","study-and-site-registry","protocol-versioning","pseudonymous-visit-scheduling","organization-scoped-audit","study-milestone-tracking","study-oversight-analytics","quality-deviation-capa"],integrations:[]}));
app.use("/api/v1",operationsRouter);
app.use((_req,res)=>res.status(404).json({error:{code:"NOT_FOUND",message:"Resource not found"}}));
app.use((error:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{logger.error({err:error},"request failed");const candidate=error as {code?:number};if(candidate?.code===11000)return res.status(409).json({error:{code:"DUPLICATE_RESOURCE",message:"A resource with this organization-scoped identifier already exists"}});res.status(500).json({error:{code:"INTERNAL_ERROR",message:"An unexpected error occurred"}});});
