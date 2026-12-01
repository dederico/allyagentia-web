import express from "express";
import helmet from "helmet";
import { clearCookie, requireAdmin, setCookie, trusted, verifyPassword } from "./auth.js";
import { slugify } from "./naming.js";
import { campaignPage, dashboardPage } from "./templates.js";
import { blogPage, blogPostPage, contactPage, homePage } from "./site-templates.js";
import { globalRateLimit } from "../rate-limit.js";
const SOURCES=new Set(["facebook","instagram","x","tiktok","whatsapp","direct","unknown"]);
function exact(body,keys){if(!body||typeof body!=="object"||Array.isArray(body))return false;const actual=Object.keys(body).sort(),expected=[...keys].sort();return actual.length===expected.length&&actual.every((key,index)=>key===expected[index]);}
export function createAguaApp({config,store,robot}) { const app=express(); app.set("trust proxy",1); app.use(helmet({contentSecurityPolicy:{directives:{imgSrc:["'self'","data:","https://img1.wsimg.com","https://i.vimeocdn.com"],frameSrc:["'self'","https://player.vimeo.com"],fontSrc:["'self'","https://fonts.gstatic.com"],mediaSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'","https://fonts.googleapis.com"]}}})); app.use(express.json({limit:"16kb"})); app.use("/aguaincendio",express.static(new URL("../../public/aguaincendio",import.meta.url).pathname,{maxAge:"1h"}));
  app.get("/health",(_req,res)=>res.json({ok:true,product:"aguaincendio",storage:store.kind}));
  app.get("/",(_req,res)=>res.type("html").send(homePage()));
  app.get(["/contactanos","/cont%C3%A1ctanos","/contáctanos"],(_req,res)=>res.type("html").send(contactPage()));
  app.get("/blog",(_req,res)=>res.type("html").send(blogPage()));
  app.get("/blog/f/:slug",(req,res,next)=>{const page=blogPostPage(req.params.slug);if(!page)return next();res.type("html").send(page);});
  app.get(["/m/login","/m/reset","/m/create","/m/create-account","/ola/services/hablemos-de-lo-que-necesitas"],(_req,res)=>res.redirect(302,"/cont%C3%A1ctanos"));
  app.get("/api/aguaincendio/campaigns/:slug/images/:key",async(req,res)=>{const media=await store.getImage(slugify(req.params.slug),slugify(req.params.key));if(!media)return res.sendStatus(404);res.type(media.mimeType).set("Cache-Control","public,max-age=3600").send(media.bytes);});
  app.get("/api/aguaincendio/campaigns/:slug/video",async(req,res)=>{const media=await store.getVideo(slugify(req.params.slug));if(!media)return res.sendStatus(404);res.type(media.mimeType).set("Cache-Control","public,max-age=3600").send(media.bytes);});
  app.post("/api/aguaincendio/campaigns/:slug/traffic",globalRateLimit({capacity:300,windowMs:60_000}),async(req,res)=>{if(!exact(req.body,["source"])||!SOURCES.has(String(req.body.source).toLowerCase()))return res.status(400).json({error:"Fuente inválida."});const source=String(req.body.source).toLowerCase();const ok=await store.incrementTraffic(slugify(req.params.slug),source,new Date().toISOString().slice(0,10));res.status(ok?204:404).end();});
  app.post("/api/aguaincendio/campaigns/:slug/votes",globalRateLimit({capacity:120,windowMs:60_000}),async(req,res)=>{if(!trusted(req,config))return res.status(403).json({error:"Origen no permitido."});if(!exact(req.body,["candidateKey"]))return res.status(400).json({error:"Opción inválida."});const ok=await store.incrementVote(slugify(req.params.slug),slugify(req.body.candidateKey));res.status(ok?201:400).json(ok?{ok:true}:{error:"Opción inválida."});});
  app.post("/api/aguaincendio/admin/login",globalRateLimit({capacity:12,windowMs:5*60_000}),(req,res)=>{if(!exact(req.body,["password"])||!trusted(req,config)||!verifyPassword(req.body.password,config.adminPasswordHash)||!config.sessionSecret)return res.status(401).json({error:"Credenciales inválidas."});setCookie(res,config);res.json({ok:true});});
  const admin=requireAdmin(config); app.get("/api/aguaincendio/admin/:slug/summary",admin,async(req,res)=>{const data=await store.getSummary(slugify(req.params.slug));res.status(data?200:404).json(data||{error:"No encontrada."});});
  app.post("/api/aguaincendio/admin/sync",admin,async(req,res,next)=>{if(!trusted(req,config))return res.status(403).end();try{res.json(await robot.sync());}catch(error){next(error);}});
  app.post("/api/aguaincendio/admin/:slug/generate",admin,async(req,res,next)=>{if(!trusted(req,config))return res.status(403).end();try{res.status(202).json(await robot.generate(slugify(req.params.slug)));}catch(error){next(error);}});
  app.post("/api/aguaincendio/admin/logout",admin,(req,res)=>{clearCookie(res,config);res.status(204).end();});
  app.post("/api/aguaincendio/system/sync",async(req,res,next)=>{if(!config.syncSecret||req.get("authorization")!==`Bearer ${config.syncSecret}`)return res.status(401).end();try{res.json(await robot.sync());}catch(error){next(error);}});
  app.get("/:city/dashboard",async(req,res,next)=>{const campaign=await store.getCampaign(slugify(req.params.city));if(!campaign)return next();res.type("html").send(dashboardPage(campaign));});
  app.get("/:name",async(req,res,next)=>{const dashboard=req.params.name.endsWith("_dashboard");const slug=slugify(dashboard?req.params.name.slice(0,-10):req.params.name);const campaign=await store.getCampaign(slug);if(!campaign)return next();res.type("html").send(dashboard?dashboardPage(campaign):campaignPage(campaign));});
  app.use((_req,res)=>res.status(404).type("html").send("<!doctype html><html><body><h1>Campaña no disponible</h1></body></html>")); app.use((error,_req,res,_next)=>{console.error("aguaincendio_failed",error);res.status(500).json({error:"Error interno."});}); return app; }
