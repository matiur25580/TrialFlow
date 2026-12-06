import mongoose from "mongoose";
import {app} from "./app.js";
import {env} from "./config.js";
import {logger} from "./logger.js";
await mongoose.connect(env.MONGODB_URI);
app.listen(env.PORT,()=>logger.info({port:env.PORT},"TrialFlow API listening"));
