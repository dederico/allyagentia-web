import crypto from "node:crypto";
import { hashPassword } from "../src/auth.js";

const password = process.env.ADMIN_PASSWORD;
if (!password || password.length < 12) {
  console.error("Define ADMIN_PASSWORD con al menos 12 caracteres sólo para ejecutar este comando.");
  process.exit(1);
}

console.log(`ADMIN_PASSWORD_HASH=${hashPassword(password)}`);
console.log(`SESSION_SECRET=${crypto.randomBytes(48).toString("base64url")}`);
