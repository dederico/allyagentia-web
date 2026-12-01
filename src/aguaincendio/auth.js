import crypto from "node:crypto";
const COOKIE = "aguaincendio_admin";
function sign(value, secret) { return crypto.createHmac("sha256", secret).update(value).digest("base64url"); }
function safe(left,right) { const a=Buffer.from(left); const b=Buffer.from(right); return a.length===b.length && crypto.timingSafeEqual(a,b); }
export function verifyPassword(password, encoded) { const [scheme,salt,expected]=String(encoded).split("$"); if(scheme!=="scrypt"||!salt||!expected)return false; const actual=crypto.scryptSync(String(password),salt,Buffer.from(expected,"hex").length).toString("hex"); return safe(actual,expected); }
export function sessionToken(secret) { const payload=Buffer.from(JSON.stringify({exp:Date.now()+8*60*60*1000})).toString("base64url"); return `${payload}.${sign(payload,secret)}`; }
export function validSession(token,secret) { if(!token||!secret)return false; const [payload,sig]=token.split("."); if(!payload||!sig||!safe(sign(payload,secret),sig))return false; try{return JSON.parse(Buffer.from(payload,"base64url")).exp>Date.now();}catch{return false;} }
function cookie(req) { return Object.fromEntries((req.headers.cookie||"").split(";").map((item)=>item.trim().split("=")).filter(([key,value])=>key&&value))[COOKIE]; }
export function requireAdmin(config) { return (req,res,next)=>validSession(cookie(req),config.sessionSecret)?next():res.status(401).json({error:"No autorizado."}); }
export function setCookie(res,config) { res.set("Set-Cookie",`${COOKIE}=${sessionToken(config.sessionSecret)}; Path=/api/aguaincendio/admin; HttpOnly; SameSite=Strict; Max-Age=28800${config.production?"; Secure":""}`); }
export function clearCookie(res,config) { res.set("Set-Cookie",`${COOKIE}=; Path=/api/aguaincendio/admin; HttpOnly; SameSite=Strict; Max-Age=0${config.production?"; Secure":""}`); }
export function trusted(req,config) { const origin=req.get("origin"); const requestOrigin=`${req.protocol}://${req.get("host")}`; return !origin||origin===requestOrigin||origin===config.publicOrigin||origin===config.publicOrigin.replace("https://","https://www."); }
