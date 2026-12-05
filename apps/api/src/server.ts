import mongoose from "mongoose";
import {app} from "./app.js";
import {env} from "./config.js";
import {logger} from "./logger.js";
const server=app.listen(env.PORT,()=>logger.info({port:env.PORT},"TrialFlow API listening"));
async function shutdown(signal:string){logger.info({signal},"shutting down");server.close();await mongoose.disconnect().catch(()=>undefined);process.exit(0);}
process.on("SIGINT",()=>void shutdown("SIGINT"));
process.on("SIGTERM",()=>void shutdown("SIGTERM"));
