import crypto from "node:crypto";
const COOKIE = "aguaincendio_admin";
const VOTER_COOKIE = "aguaincendio_voter";
function sign(value, secret) { return crypto.createHmac("sha256", secret).update(value).digest("base64url"); }
function safe(left,right) { const a=Buffer.from(left); const b=Buffer.from(right); return a.length===b.length && crypto.timingSafeEqual(a,b); }
export function verifyPassword(password, encoded) { const [scheme,salt,expected]=String(encoded).split("$"); if(scheme!=="scrypt"||!salt||!expected)return false; const actual=crypto.scryptSync(String(password),salt,Buffer.from(expected,"hex").length).toString("hex"); return safe(actual,expected); }
export function sessionToken(secret) { const payload=Buffer.from(JSON.stringify({exp:Date.now()+8*60*60*1000})).toString("base64url"); return `${payload}.${sign(payload,secret)}`; }
export function validSession(token,secret) { if(!token||!secret)return false; const [payload,sig]=token.split("."); if(!payload||!sig||!safe(sign(payload,secret),sig))return false; try{return JSON.parse(Buffer.from(payload,"base64url")).exp>Date.now();}catch{return false;} }
function decodeCookie(value) { try { return decodeURIComponent(value); } catch { return value; } }
function cookies(req) { return Object.fromEntries((req.headers.cookie||"").split(";").map((item)=>item.trim().split("=")).filter(([key,value])=>key&&value).map(([key,value])=>[key,decodeCookie(value)])); }
function voterToken(secret) { const payload=Buffer.from(JSON.stringify({id:crypto.randomBytes(24).toString("base64url"),exp:Date.now()+2*365*24*60*60*1000})).toString("base64url"); return `${payload}.${sign(payload,secret)}`; }
function voterId(token,secret) { if(!token||!secret)return ""; const [payload,sig]=token.split("."); if(!payload||!sig||!safe(sign(payload,secret),sig))return ""; try{const value=JSON.parse(Buffer.from(payload,"base64url"));return value.exp>Date.now()&&typeof value.id==="string"?value.id:"";}catch{return "";} }
function voterHash(id,secret) { return id ? crypto.createHmac("sha256",secret).update(`voter:${id}`).digest("hex") : ""; }
export function currentVoter(req,config) { if(!config.sessionSecret)return ""; return voterHash(voterId(cookies(req)[VOTER_COOKIE],config.sessionSecret),config.sessionSecret); }
export function ensureVoter(req,res,config) { if(!config.sessionSecret)return ""; let token=cookies(req)[VOTER_COOKIE],id=voterId(token,config.sessionSecret); if(!id){token=voterToken(config.sessionSecret);id=voterId(token,config.sessionSecret);res.append("Set-Cookie",`${VOTER_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=63072000${config.production?"; Secure":""}`);} return voterHash(id,config.sessionSecret); }
export function requestNetworkHash(req,config,slug,day) { const secret=config.antifraudSecret||config.sessionSecret;if(!secret)return "";const address=req.ip||req.socket?.remoteAddress||"unknown";return crypto.createHmac("sha256",secret).update(`network:${slug}:${day}:${address}`).digest("hex"); }
export function requireAdmin(config) { return (req,res,next)=>validSession(cookies(req)[COOKIE],config.sessionSecret)?next():res.status(401).json({error:"No autorizado."}); }
export function setCookie(res,config) { res.set("Set-Cookie",`${COOKIE}=${sessionToken(config.sessionSecret)}; Path=/api/aguaincendio/admin; HttpOnly; SameSite=Strict; Max-Age=28800${config.production?"; Secure":""}`); }
export function clearCookie(res,config) { res.set("Set-Cookie",`${COOKIE}=; Path=/api/aguaincendio/admin; HttpOnly; SameSite=Strict; Max-Age=0${config.production?"; Secure":""}`); }
export function trusted(req,config,{allowMissing=true}={}) { const origin=req.get("origin"); const requestOrigin=`${req.protocol}://${req.get("host")}`; return (!origin&&allowMissing)||origin===requestOrigin||origin===config.publicOrigin||origin===config.publicOrigin.replace("https://","https://www."); }
export function trustedPublicOrigin(req,config) { const origin=req.get("origin");if(!origin)return false;const allowed=new Set([config.publicOrigin,config.publicOrigin.replace("https://","https://www."),config.publicOrigin.replace("https://www.","https://")]);return allowed.has(origin); }
