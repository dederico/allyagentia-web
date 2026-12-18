import assert from "node:assert/strict";
import crypto from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { createAguaApp } from "../src/aguaincendio/app.js";
import { AguaMemoryStore } from "../src/aguaincendio/store.js";
import { validateFolder } from "../src/aguaincendio/naming.js";
import { videoPrompt } from "../src/aguaincendio/prompt.js";
import { AguaRobot } from "../src/aguaincendio/robot.js";
import { canonicalAguaUrl, isAguaAlias, isAguaHost } from "../src/aguaincendio/host-routing.js";
import { campaignPhase } from "../src/aguaincendio/schedule.js";
import sharp from "sharp";

function passwordHash(password) { const salt="0123456789abcdef0123456789abcdef"; return `scrypt$${salt}$${crypto.scryptSync(password,salt,64).toString("hex")}`; }

test("convierte una carpeta de Drive en campaña", () => {
  const result=validateFolder({id:"city",name:"Santiago"},[
    {id:"a",name:"juan_perez.jpg",mimeType:"image/jpeg"},
    {id:"b",name:"pedro_fernandez.png",mimeType:"image/png"},
    {id:"c",name:"sofia_martinez.webp",mimeType:"image/webp"},
    {id:"logo",name:"logo.jpg",mimeType:"image/jpeg"}
  ]);
  assert.equal(result.valid,true); assert.equal(result.campaign.slug,"santiago"); assert.deepEqual(result.campaign.candidates.map((item)=>item.name),["Juan Perez","Pedro Fernandez","Sofia Martinez"]);
});

test("protege rutas del sitio y normaliza nombres de carpetas", () => {
  const files=[
    {id:"a",name:"ana.jpg",mimeType:"image/jpeg"},
    {id:"b",name:"beto.png",mimeType:"image/png"}
  ];
  const reserved=validateFolder({id:"reserved",name:"servicios"},files);
  assert.equal(reserved.valid,false); assert.match(reserved.reason,/reservado/);
  const campaign=validateFolder({id:"city",name:"Santa Catarina_MC"},files);
  assert.equal(campaign.valid,true); assert.equal(campaign.campaign.slug,"santa-catarina-mc"); assert.equal(campaign.campaign.cityName,"Santa Catarina MC");
});

test("acepta campañas de cuatro personas", () => {
  const result=validateFolder({id:"city",name:"Saltillo"},[
    {id:"a",name:"01_ana.jpg",mimeType:"image/jpeg"},
    {id:"b",name:"02_beto.png",mimeType:"image/png"},
    {id:"c",name:"03_carla.webp",mimeType:"image/webp"},
    {id:"d",name:"04_diego.jpg",mimeType:"image/jpeg"}
  ]);
  assert.equal(result.valid,true);
  assert.equal(result.campaign.candidates.length,4);
  const prompt=videoPrompt(result.campaign);
  assert.match(prompt,/balanced two-by-two composition/);
  assert.match(prompt,/one single large metallic VS symbol/);
});

test("el prompt de Gemini no comparte nombres de personas", () => {
  const campaign={cityName:"Gobernatura",candidates:[
    {name:"Nombre Privado Uno"},
    {name:"Nombre Privado Dos"},
    {name:"Nombre Privado Tres"}
  ]};
  const prompt=videoPrompt(campaign);
  for(const candidate of campaign.candidates) assert.equal(prompt.includes(candidate.name),false);
  assert.match(prompt,/first 3 reference images/);
  assert.match(prompt,/exactly the same depth plane, baseline, and camera distance/);
  assert.match(prompt,/No person may overlap, cover, occlude/);
  assert.match(prompt,/center adult must not be pushed forward or enlarged/);
  assert.match(prompt,/¡VOTA AQUÍ!/);
  assert.match(prompt,/logo prominently at the beginning/);
  assert.match(prompt,/absolute last shot/);
  assert.match(prompt,/Hold this final call-to-action card until the video ends/);
});

test("rutas AguaIncendio registran votos agregados y protegen dashboard", async (context) => {
  const store=new AguaMemoryStore(1); await store.upsertCampaign({slug:"santiago",cityName:"Santiago",folderId:"city",assetFingerprint:"one",logoData:Buffer.from("logo"),logoMime:"image/jpeg",candidates:[
    {key:"juan-perez",name:"Juan Perez",fileId:"a",sourceName:"juan.jpg",mimeType:"image/jpeg",imageData:Buffer.from("a"),order:0},
    {key:"pedro-fernandez",name:"Pedro Fernandez",fileId:"b",sourceName:"pedro.jpg",mimeType:"image/jpeg",imageData:Buffer.from("b"),order:1},
    {key:"sofia-martinez",name:"Sofia Martinez",fileId:"c",sourceName:"sofia.jpg",mimeType:"image/jpeg",imageData:Buffer.from("c"),order:2}
  ]});
  await store.setVideo("santiago",Buffer.from("video"));
  const password="secreta"; const config={production:false,publicOrigin:"http://127.0.0.1",adminPasswordHash:passwordHash(password),sessionSecret:"session-secret",syncSecret:"sync",autoGenerateVideo:false};
  const app=createAguaApp({config,store,robot:{async sync(){return{processed:[]};},async generate(){return{status:"ready"};}}}); const server=app.listen(0,"127.0.0.1"); context.after(()=>server.close()); await once(server,"listening"); const origin=`http://127.0.0.1:${server.address().port}`;config.publicOrigin=origin;
  const page=await fetch(`${origin}/santiago`); assert.equal(page.status,200); const voterCookie=page.headers.get("set-cookie").split(";")[0]; const html=await page.text(); assert.match(html,/poster="\/aguaincendio\/logo\.jpg"/); assert.match(html,/<video[^>]+autoplay[^>]+muted/); assert.match(html,/class="sound-toggle"/); assert.match(html,/SONDEO ABIERTO/); assert.doesNotMatch(html,/SONDEO DEMOSTRATIVO/); assert.match(html,/property="og:description" content="Juan Perez, Pedro Fernandez o Sofia Martinez\. Vota y mira el resultado al instante\."/); assert.match(html,/data-share-version="[a-f0-9]{12}"/); assert.doesNotMatch(html,/Vota para ver el resultado/); assert.match(html,/alt="Fotografía de Juan Perez"/); assert.match(html,/alt="Fotografía de Pedro Fernandez"/); assert.match(html,/alt="Fotografía de Sofia Martinez"/); assert.match(html,/Compártelo por WhatsApp/); assert.match(html,/¿Quieres saber qué piensan de verdad tus electores\?/); assert.match(html,/AguaIncendioMX/); assert.doesNotMatch(html,/video-names/); assert.equal((html.match(/data-key=/g)||[]).length,3);
  assert.equal((await fetch(`${origin}/api/aguaincendio/system/campaigns/santiago/content`,{method:"PATCH",headers:{authorization:"Bearer incorrecto","content-type":"application/json"},body:JSON.stringify({h1:"Título privado"})})).status,401);
  const contentUpdate=await fetch(`${origin}/api/aguaincendio/system/campaigns/santiago/content`,{method:"PATCH",headers:{authorization:"Bearer sync","content-type":"application/json"},body:JSON.stringify({h1:"Una pregunta especial para Santiago",h1Size:"small",intro:"Este texto sólo aparece en Santiago.",seoTitle:"Santiago especial | AguaIncendio",metaDescription:"Descripción social de Santiago.",ogTitle:"Título social de Santiago",ogDescription:"Descripción Open Graph.",ogImage:"https://aguaincendio.mx/aguaincendio/og-santiago.jpg",twitterCard:"summary_large_image",closesAt:"2099-12-13T23:59:00-06:00"})}); assert.equal(contentUpdate.status,200);
  const customized=await fetch(`${origin}/santiago`); const customizedHtml=await customized.text(); assert.match(customizedHtml,/Una pregunta especial para Santiago/); assert.match(customizedHtml,/class="h1-small"/); assert.match(customizedHtml,/Este texto sólo aparece en Santiago/); assert.match(customizedHtml,/class="campaign-countdown"/); assert.match(customizedHtml,/data-opens-at=""/); assert.match(customizedHtml,/data-closes-at="2099-12-13T23:59:00-06:00"/); assert.match(customizedHtml,/<title>Santiago especial \| AguaIncendio<\/title>/); assert.match(customizedHtml,/property="og:title" content="Título social de Santiago"/); assert.match(customizedHtml,/property="og:image" content="https:\/\/aguaincendio\.mx\/api\/aguaincendio\/campaigns\/santiago\/og\.jpg\?v=[a-f0-9]{12}"/);
  const ogResponse=await fetch(`${origin}/api/aguaincendio/campaigns/santiago/og.jpg`); assert.equal(ogResponse.status,200); assert.match(ogResponse.headers.get("content-type"),/image\/jpeg/); const ogMetadata=await sharp(Buffer.from(await ogResponse.arrayBuffer())).metadata(); assert.equal(ogMetadata.width,1200); assert.equal(ogMetadata.height,630);
  const campaignsResponse=await fetch(`${origin}/api/aguaincendio/campaigns`); assert.equal(campaignsResponse.status,200); assert.deepEqual((await campaignsResponse.json()).campaigns.map((item)=>item.slug),["santiago"]);
  assert.equal((await fetch(`${origin}/api/aguaincendio/campaigns/santiago/traffic`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({source:"facebook"})})).status,204);
  const initialResults=await fetch(`${origin}/api/aguaincendio/campaigns/santiago/results`,{headers:{cookie:voterCookie}}); assert.equal(initialResults.status,200); assert.equal((await initialResults.json()).totalVotes,0);
  const ballotResponse=await fetch(`${origin}/api/aguaincendio/campaigns/santiago/ballots`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:voterCookie},body:JSON.stringify({source:"facebook"})});assert.equal(ballotResponse.status,201);const ballot=(await ballotResponse.json()).ballotToken;
  assert.equal((await fetch(`${origin}/api/aguaincendio/campaigns/santiago/votes`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:voterCookie},body:JSON.stringify({candidateKey:"juan-perez",ballotToken:ballot})})).status,201);
  const replay=await fetch(`${origin}/api/aguaincendio/campaigns/santiago/votes`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:voterCookie},body:JSON.stringify({candidateKey:"pedro-fernandez",ballotToken:ballot})});assert.equal(replay.status,409);assert.equal((await replay.json()).code,"invalid_ballot");
  const duplicateBallotResponse=await fetch(`${origin}/api/aguaincendio/campaigns/santiago/ballots`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:voterCookie},body:JSON.stringify({source:"facebook"})});const duplicateBallot=(await duplicateBallotResponse.json()).ballotToken;
  const duplicate=await fetch(`${origin}/api/aguaincendio/campaigns/santiago/votes`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:voterCookie},body:JSON.stringify({candidateKey:"pedro-fernandez",ballotToken:duplicateBallot})}); assert.equal(duplicate.status,409); assert.equal((await duplicate.json()).code,"already_voted");
  const publicResponse=await fetch(`${origin}/api/aguaincendio/campaigns/santiago/results`,{headers:{cookie:voterCookie}}); assert.equal(publicResponse.status,200); const publicData=await publicResponse.json(); assert.equal(publicData.totalVotes,1); assert.equal(publicData.candidates.length,3); assert.equal("totalVisits" in publicData,false); assert.equal("trafficBySource" in publicData,false); assert.equal("security" in publicData,false);
  const closeUpdate=await fetch(`${origin}/api/aguaincendio/system/campaigns/santiago/content`,{method:"PATCH",headers:{authorization:"Bearer sync","content-type":"application/json"},body:JSON.stringify({closesAt:"2000-01-01T00:00:00Z"})}); assert.equal(closeUpdate.status,200);
  const closedVote=await fetch(`${origin}/api/aguaincendio/campaigns/santiago/votes`,{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify({candidateKey:"pedro-fernandez"})}); assert.equal(closedVote.status,410); assert.equal((await closedVote.json()).code,"poll_closed");
  const privateDashboard=await fetch(`${origin}/santiago_dashboard`);assert.match(await privateDashboard.text(),/Monitor privado de ataques/);assert.equal((await fetch(`${origin}/api/aguaincendio/admin/santiago/security`)).status,401);
  const login=await fetch(`${origin}/api/aguaincendio/admin/login`,{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify({password})}); assert.equal(login.status,200); const cookie=login.headers.get("set-cookie").split(";")[0];
  const response=await fetch(`${origin}/api/aguaincendio/admin/santiago/summary`,{headers:{cookie}}); const data=await response.json(); assert.equal(data.totalVotes,1);assert.equal(data.totalVisits,3);assert.equal(data.integrity.receiptBackedVotes,1);assert.equal(data.integrity.ballotProtectedVotes,1);assert.equal(data.integrity.legacyUnverifiedVotes,0);
  const securityResponse=await fetch(`${origin}/api/aguaincendio/admin/santiago/security`,{headers:{cookie}});assert.equal(securityResponse.status,200);const security=await securityResponse.json();assert.equal(security.accepted,1);assert.equal(security.blocked,3);assert.equal(security.totalAttempts,4);assert.equal(security.signatures.length,1);assert.equal("networkHash" in security.signatures[0],false);
  const statusResponse=await fetch(`${origin}/api/aguaincendio/admin/santiago/status`,{headers:{cookie}}); const statusData=await statusResponse.json(); assert.equal(statusData.hasVideo,true); assert.equal(statusData.videoStatus,"ready");
  const upload=await fetch(`${origin}/api/aguaincendio/admin/santiago/video`,{method:"POST",headers:{cookie,origin,"content-type":"video/mp4"},body:Buffer.from("replacement-video")}); assert.equal(upload.status,201); assert.equal((await store.getVideo("santiago")).bytes.toString(),"replacement-video");
  assert.equal((await fetch(`${origin}/api/aguaincendio/system/campaigns/santiago`,{method:"DELETE",headers:{authorization:"Bearer incorrecto"}})).status,401);
  const archived=await fetch(`${origin}/api/aguaincendio/system/campaigns/santiago`,{method:"DELETE",headers:{authorization:"Bearer sync"}}); assert.equal(archived.status,200); assert.deepEqual(await archived.json(),{ok:true,slug:"santiago",archived:true});
  assert.equal(await store.getCampaign("santiago"),null); assert.equal(await store.getVideo("santiago"),null); assert.equal(await store.getImage("santiago","juan-perez"),null); assert.deepEqual(await store.listCampaigns(),[]);
});

test("boleta de un solo uso bloquea voto directo, repetición y rotación de cookie en la misma red", async (context) => {
  const store=new AguaMemoryStore(1);await store.upsertCampaign({slug:"seguro",cityName:"Seguro",folderId:"secure",assetFingerprint:"secure",candidates:[
    {key:"ana",name:"Ana",fileId:"a",sourceName:"ana.jpg",mimeType:"image/jpeg",imageData:Buffer.from("a"),order:0},
    {key:"beto",name:"Beto",fileId:"b",sourceName:"beto.jpg",mimeType:"image/jpeg",imageData:Buffer.from("b"),order:1}
  ]});
  const config={production:false,publicOrigin:"http://127.0.0.1",adminPasswordHash:"",sessionSecret:"secure-session",antifraudSecret:"secure-antifraud",maxVotesPerNetworkHour:1,syncSecret:"",autoGenerateVideo:false};
  const app=createAguaApp({config,store,robot:{async sync(){return{};}}});const server=app.listen(0,"127.0.0.1");context.after(()=>server.close());await once(server,"listening");const origin=`http://127.0.0.1:${server.address().port}`;config.publicOrigin=origin;
  const direct=await fetch(`${origin}/api/aguaincendio/campaigns/seguro/votes`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({candidateKey:"ana",ballotToken:"a".repeat(43)})});assert.equal(direct.status,403);assert.equal((await direct.json()).code,"untrusted_origin");
  const noCookie=await fetch(`${origin}/api/aguaincendio/campaigns/seguro/ballots`,{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify({source:"direct"})});assert.equal(noCookie.status,403);assert.equal((await noCookie.json()).code,"voter_cookie_required");
  const pageOne=await fetch(`${origin}/seguro`),cookieOne=pageOne.headers.get("set-cookie").split(";")[0];
  const ballotOneResponse=await fetch(`${origin}/api/aguaincendio/campaigns/seguro/ballots`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:cookieOne},body:JSON.stringify({source:"direct"})});const ballotOne=(await ballotOneResponse.json()).ballotToken;
  const first=await fetch(`${origin}/api/aguaincendio/campaigns/seguro/votes`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:cookieOne},body:JSON.stringify({candidateKey:"ana",ballotToken:ballotOne})});assert.equal(first.status,201);
  const replay=await fetch(`${origin}/api/aguaincendio/campaigns/seguro/votes`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:cookieOne},body:JSON.stringify({candidateKey:"beto",ballotToken:ballotOne})});assert.equal(replay.status,409);assert.equal((await replay.json()).code,"invalid_ballot");
  const pageTwo=await fetch(`${origin}/seguro`),cookieTwo=pageTwo.headers.get("set-cookie").split(";")[0];assert.notEqual(cookieTwo,cookieOne);
  const ballotTwoResponse=await fetch(`${origin}/api/aguaincendio/campaigns/seguro/ballots`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:cookieTwo},body:JSON.stringify({source:"direct"})});const ballotTwo=(await ballotTwoResponse.json()).ballotToken;
  const rotated=await fetch(`${origin}/api/aguaincendio/campaigns/seguro/votes`,{method:"POST",headers:{"content-type":"application/json",origin,cookie:cookieTwo},body:JSON.stringify({candidateKey:"beto",ballotToken:ballotTwo})});assert.equal(rotated.status,429);assert.equal((await rotated.json()).code,"network_limited");assert.equal((await store.getPublicResults("seguro")).totalVotes,1);const security=await store.getSecuritySummary("seguro");assert.equal(security.totalAttempts,4);assert.equal(security.accepted,1);assert.equal(security.blocked,3);assert.deepEqual(new Set(security.outcomes.map((item)=>item.outcome)),new Set(["accepted","untrusted_origin","invalid_ballot","network_limited"]));
});

test("los ajustes publicados conservan el conteo bruto y siguen aceptando votos nuevos", async () => {
  const store=new AguaMemoryStore(1);await store.upsertCampaign({slug:"ajustable",cityName:"Ajustable",folderId:"adjust",assetFingerprint:"adjust",candidates:[
    {key:"ana",name:"Ana",fileId:"a",sourceName:"ana.jpg",mimeType:"image/jpeg",imageData:Buffer.from("a"),order:0}
  ]});
  assert.equal(await store.incrementVote("ajustable","ana","voter-one"),"recorded");
  store.adjustments.set("ajustable|ana",4);
  let results=await store.getPublicResults("ajustable");assert.equal(results.totalVotes,5);assert.equal(results.candidates[0].count,5);
  let summary=await store.getSummary("ajustable");assert.equal(summary.integrity.rawVotes,1);assert.equal(summary.integrity.adjustmentVotes,4);assert.equal(summary.integrity.receiptBackedVotes,1);
  assert.equal(await store.incrementVote("ajustable","ana","voter-two"),"recorded");
  results=await store.getPublicResults("ajustable");assert.equal(results.totalVotes,6);
  summary=await store.getSummary("ajustable");assert.equal(summary.integrity.rawVotes,2);assert.equal(summary.integrity.adjustmentVotes,4);
});

test("agenda campañas y aplica apertura y cierre automáticos", async (context) => {
  assert.equal(campaignPhase({opensAt:"2099-01-01T00:00:00-06:00"}),"scheduled");
  assert.equal(campaignPhase({opensAt:"2000-01-01T00:00:00Z",closesAt:"2099-01-01T00:00:00Z"}),"open");
  assert.equal(campaignPhase({closesAt:"2000-01-01T00:00:00Z"}),"closed");
  const store=new AguaMemoryStore(1); await store.upsertCampaign({slug:"saltillo",cityName:"Saltillo",folderId:"city",assetFingerprint:"schedule",candidates:[
    {key:"ana",name:"Ana",fileId:"a",sourceName:"ana.jpg",mimeType:"image/jpeg",imageData:Buffer.from("a"),order:0},
    {key:"beto",name:"Beto",fileId:"b",sourceName:"beto.jpg",mimeType:"image/jpeg",imageData:Buffer.from("b"),order:1}
  ]});
  const password="agenda-secreta"; const config={production:false,publicOrigin:"http://127.0.0.1",adminPasswordHash:passwordHash(password),sessionSecret:"agenda-session",syncSecret:"sync",autoGenerateVideo:false};
  const app=createAguaApp({config,store,robot:{async sync(){return{};}}}); const server=app.listen(0,"127.0.0.1"); context.after(()=>server.close()); await once(server,"listening"); const origin=`http://127.0.0.1:${server.address().port}`; config.publicOrigin=origin;
  const agendaPage=await fetch(`${origin}/agenda_dashboard`); assert.equal(agendaPage.status,200); assert.match(await agendaPage.text(),/Agenda de careos/);
  assert.equal((await fetch(`${origin}/api/aguaincendio/admin/schedule`)).status,401);
  assert.equal((await fetch(`${origin}/api/aguaincendio/admin/saltillo`,{method:"DELETE",headers:{origin}})).status,401);
  const agendaScript=await (await fetch(`${origin}/aguaincendio/agenda.js?v=20261218-1`)).text();assert.match(agendaScript,/\["Eliminar", "delete"\]/);assert.match(agendaScript,/escribe exactamente/);
  const login=await fetch(`${origin}/api/aguaincendio/admin/login`,{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify({password})}); assert.equal(login.status,200); const cookie=login.headers.get("set-cookie").split(";")[0];
  const scheduleHeaders={cookie,origin,"content-type":"application/json"};
  const scheduled=await fetch(`${origin}/api/aguaincendio/admin/saltillo/schedule`,{method:"PATCH",headers:scheduleHeaders,body:JSON.stringify({opensAt:"2099-01-01T09:00:00-06:00",closesAt:"2099-01-07T23:59:00-06:00"})}); assert.equal(scheduled.status,200); assert.equal((await scheduled.json()).campaign.phase,"scheduled");
  assert.deepEqual((await (await fetch(`${origin}/api/aguaincendio/campaigns`)).json()).campaigns,[]);
  const scheduledResults=await fetch(`${origin}/api/aguaincendio/campaigns/saltillo/results`); assert.equal(scheduledResults.status,403); assert.equal((await scheduledResults.json()).code,"poll_not_open");
  const scheduledVote=await fetch(`${origin}/api/aguaincendio/campaigns/saltillo/votes`,{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify({candidateKey:"ana"})}); assert.equal(scheduledVote.status,403);
  const scheduledHtml=await (await fetch(`${origin}/saltillo`)).text(); assert.match(scheduledHtml,/data-phase="scheduled"/); assert.equal((scheduledHtml.match(/data-key="[^"]+" disabled/g)||[]).length,2);
  const invalid=await fetch(`${origin}/api/aguaincendio/admin/saltillo/schedule`,{method:"PATCH",headers:scheduleHeaders,body:JSON.stringify({opensAt:"2099-01-08T09:00:00-06:00"})}); assert.equal(invalid.status,400);
  const opened=await fetch(`${origin}/api/aguaincendio/admin/saltillo/schedule`,{method:"PATCH",headers:scheduleHeaders,body:JSON.stringify({opensAt:"2000-01-01T09:00:00-06:00",closesAt:"2099-01-07T23:59:00-06:00"})}); assert.equal(opened.status,200); assert.equal((await opened.json()).campaign.phase,"open");
  assert.deepEqual((await (await fetch(`${origin}/api/aguaincendio/campaigns`)).json()).campaigns.map((item)=>item.slug),["saltillo"]);
  assert.equal((await fetch(`${origin}/api/aguaincendio/campaigns/saltillo/results`)).status,200);
  const closed=await fetch(`${origin}/api/aguaincendio/admin/saltillo/schedule`,{method:"PATCH",headers:scheduleHeaders,body:JSON.stringify({opensAt:null,closesAt:"2000-01-02T09:00:00-06:00"})}); assert.equal(closed.status,200); assert.equal((await closed.json()).campaign.phase,"closed");
  assert.equal((await fetch(`${origin}/api/aguaincendio/campaigns/saltillo/results`)).status,200);
  const closedVote=await fetch(`${origin}/api/aguaincendio/campaigns/saltillo/votes`,{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify({candidateKey:"ana"})}); assert.equal(closedVote.status,410);
  assert.deepEqual((await (await fetch(`${origin}/api/aguaincendio/campaigns`)).json()).campaigns,[]);
  const agendaData=await (await fetch(`${origin}/api/aguaincendio/admin/schedule`,{headers:{cookie}})).json(); assert.equal(agendaData.campaigns[0].phase,"closed");
  const deleted=await fetch(`${origin}/api/aguaincendio/admin/saltillo`,{method:"DELETE",headers:{cookie,origin}});assert.equal(deleted.status,200);assert.deepEqual(await deleted.json(),{ok:true,slug:"saltillo",deleted:true});
  assert.equal((await fetch(`${origin}/saltillo`)).status,404);assert.equal((await fetch(`${origin}/api/aguaincendio/campaigns/saltillo/results`)).status,404);
  assert.deepEqual((await (await fetch(`${origin}/api/aguaincendio/admin/schedule`,{headers:{cookie}})).json()).campaigns,[]);
  const syncAttempt=await store.upsertCampaign({slug:"saltillo",cityName:"Saltillo",folderId:"city",assetFingerprint:"schedule-new",candidates:[
    {key:"ana",name:"Ana",fileId:"a",sourceName:"ana.jpg",mimeType:"image/jpeg",imageData:Buffer.from("a"),order:0},
    {key:"beto",name:"Beto",fileId:"b",sourceName:"beto.jpg",mimeType:"image/jpeg",imageData:Buffer.from("b"),order:1}
  ]});assert.deepEqual(syncAttempt,{changed:false,deleted:true});assert.equal((await fetch(`${origin}/saltillo`)).status,404);
  assert.equal((await fetch(`${origin}/api/aguaincendio/admin/saltillo`,{method:"DELETE",headers:{cookie,origin}})).status,404);
});

test("publica el nuevo sitio de AguaIncendio y conserva las rutas dinámicas", async (context) => {
  const store=new AguaMemoryStore(1); const config={production:false,publicOrigin:"http://127.0.0.1",adminPasswordHash:"",sessionSecret:"",syncSecret:"",autoGenerateVideo:false};
  const app=createAguaApp({config,store,robot:{async sync(){return{};}}}); const server=app.listen(0,"127.0.0.1"); context.after(()=>server.close()); await once(server,"listening"); const origin=`http://127.0.0.1:${server.address().port}`;
  const home=await fetch(`${origin}/`); assert.equal(home.status,200); const homeHtml=await home.text(); assert.match(homeHtml,/Medimos\. Leemos\. Movilizamos\. Ganamos\./); assert.match(homeHtml,/id="featured-careo"/); assert.match(homeHtml,/Así se ve el campo/);
  for(const [path,text] of [["/careos","El dato se mueve en tiempo real"],["/encuestas","Lo que Nuevo León contesta"],["/termometro-nl","La temperatura de Nuevo León"],["/servicios","Del dato a la urna"],["/analisis","El dato solo no gana"],["/contacto","contacto@aguaincendio.mx"],["/aviso-de-privacidad","Aviso de privacidad"],["/careos/reglas","Reglas de participación"]]) { const response=await fetch(`${origin}${path}`); assert.equal(response.status,200,path); assert.match(await response.text(),new RegExp(text),path); }
  const legacyContact=await fetch(`${origin}/cont%C3%A1ctanos`,{redirect:"manual"}); assert.equal(legacyContact.status,302); assert.equal(legacyContact.headers.get("location"),"/contacto");
  const blog=await fetch(`${origin}/blog`,{redirect:"manual"}); assert.equal(blog.status,302); assert.equal(blog.headers.get("location"),"/analisis");
  const oldSlug=await fetch(`${origin}/gobernatura?src=whatsapp`,{redirect:"manual"}); assert.equal(oldSlug.status,308); assert.equal(oldSlug.headers.get("location"),"/gubernatura?src=whatsapp");
  const booking=await fetch(`${origin}/ola/services/hablemos-de-lo-que-necesitas`,{redirect:"manual"}); assert.equal(booking.status,302); assert.equal(booking.headers.get("location"),"/contacto");
  const staticCandidates=[
    {key:"persona-uno",name:"Persona Uno",fileId:"a",sourceName:"uno.jpg",mimeType:"image/jpeg",imageData:Buffer.from("a"),order:0},
    {key:"persona-dos",name:"Persona Dos",fileId:"b",sourceName:"dos.jpg",mimeType:"image/jpeg",imageData:Buffer.from("b"),order:1}
  ];
  await store.upsertCampaign({slug:"cienega-de-flores",cityName:"Ciénega de Flores",folderId:"cienega",assetFingerprint:"static-cienega",candidates:staticCandidates});
  await store.upsertCampaign({slug:"escobedo",cityName:"Escobedo",folderId:"escobedo",assetFingerprint:"static-escobedo",candidates:staticCandidates});
  await store.upsertCampaign({slug:"guadalupe-morena",cityName:"Guadalupe Morena",folderId:"guadalupe",assetFingerprint:"without-database-video",candidates:[
    {key:"adriana-quiroz",name:"Adriana Quiroz",fileId:"a",sourceName:"adriana.jpg",mimeType:"image/jpeg",imageData:Buffer.from("a"),order:0},
    {key:"arturo-benavides",name:"Arturo Benavides",fileId:"b",sourceName:"arturo.jpg",mimeType:"image/jpeg",imageData:Buffer.from("b"),order:1}
  ]});
  const cienegaVideo=await fetch(`${origin}/api/aguaincendio/campaigns/cienega-de-flores/video`,{redirect:"manual"}); assert.equal(cienegaVideo.status,302); assert.equal(cienegaVideo.headers.get("location"),"/aguaincendio/cienega-equal-panel.mp4");
  const staticVideo=await fetch(`${origin}/aguaincendio/cienega-equal-panel.mp4`); assert.equal(staticVideo.status,200); assert.equal(staticVideo.headers.get("content-type"),"video/mp4"); assert.ok((await staticVideo.arrayBuffer()).byteLength>100_000);
  const escobedoVideo=await fetch(`${origin}/api/aguaincendio/campaigns/escobedo/video`,{redirect:"manual"}); assert.equal(escobedoVideo.status,302); assert.equal(escobedoVideo.headers.get("location"),"/aguaincendio/escobedo.mp4");
  const escobedoStaticVideo=await fetch(`${origin}/aguaincendio/escobedo.mp4`); assert.equal(escobedoStaticVideo.status,200); assert.equal(escobedoStaticVideo.headers.get("content-type"),"video/mp4"); assert.ok((await escobedoStaticVideo.arrayBuffer()).byteLength>100_000);
  const guadalupeVideo=await fetch(`${origin}/api/aguaincendio/campaigns/guadalupe-morena/video`,{redirect:"manual"}); assert.equal(guadalupeVideo.status,302); assert.equal(guadalupeVideo.headers.get("location"),"/aguaincendio/guadalupe-morena.mp4");
  const guadalupeStaticVideo=await fetch(`${origin}/aguaincendio/guadalupe-morena.mp4`); assert.equal(guadalupeStaticVideo.status,200); assert.equal(guadalupeStaticVideo.headers.get("content-type"),"video/mp4"); assert.ok((await guadalupeStaticVideo.arrayBuffer()).byteLength>100_000);
  const guadalupePage=await fetch(`${origin}/guadalupe-morena`); const guadalupeHtml=await guadalupePage.text(); assert.equal(guadalupePage.status,200); assert.match(guadalupeHtml,/<video src="\/aguaincendio\/guadalupe-morena\.mp4"/); assert.match(guadalupeHtml,/matchup\.css\?v=20261215-4/); assert.doesNotMatch(guadalupeHtml,/<section class="versus/);
  assert.ok(guadalupeHtml.indexOf('data-key="arturo-benavides"')<guadalupeHtml.indexOf('data-key="adriana-quiroz"'));
  const matchupCss=await (await fetch(`${origin}/aguaincendio/matchup.css?v=20261215-4`)).text(); assert.match(matchupCss,/width: min\(540px, 100%, 40\.5vh\)/); assert.match(matchupCss,/\.video-matchup video[\s\S]*max-height: none/);
  await store.deleteCampaign("guadalupe-morena");assert.equal((await fetch(`${origin}/api/aguaincendio/campaigns/guadalupe-morena/video`,{redirect:"manual"})).status,404);assert.equal((await fetch(`${origin}/aguaincendio/guadalupe-morena.mp4`)).status,404);
});

test("usa Lovable como frontend automático y conserva campañas y APIs locales", async (context) => {
  const store=new AguaMemoryStore(1); await store.upsertCampaign({slug:"santiago",cityName:"Santiago",folderId:"city",assetFingerprint:"proxy",candidates:[
    {key:"ana",name:"Ana",fileId:"a",sourceName:"ana.jpg",mimeType:"image/jpeg",imageData:Buffer.from("a"),order:0},
    {key:"beto",name:"Beto",fileId:"b",sourceName:"beto.jpg",mimeType:"image/jpeg",imageData:Buffer.from("b"),order:1}
  ]});
  const calls=[]; const lovableOrigin="https://termometro-politico-nuevo-leon.lovable.app";
  const siteFetch=async(url)=>{calls.push(String(url));return new Response(`<!doctype html><html><head><link rel="canonical" href="${lovableOrigin}/"><meta property="og:url" content="${lovableOrigin}/"></head><body><h1>Último diseño de Lovable</h1></body></html>`,{headers:{"content-type":"text/html; charset=utf-8"}});};
  const config={production:true,publicOrigin:"https://aguaincendio.mx",siteOrigin:lovableOrigin,adminPasswordHash:"",sessionSecret:"",syncSecret:"",autoGenerateVideo:false};
  const app=createAguaApp({config,store,robot:{async sync(){return{};}},siteFetch}); const server=app.listen(0,"127.0.0.1"); context.after(()=>server.close()); await once(server,"listening"); const origin=`http://127.0.0.1:${server.address().port}`;
  const home=await fetch(`${origin}/`); assert.equal(home.status,200); const homeHtml=await home.text(); assert.match(homeHtml,/Último diseño de Lovable/); assert.doesNotMatch(homeHtml,/termometro-politico-nuevo-leon\.lovable\.app/); assert.match(homeHtml,/https:\/\/aguaincendio\.mx/);
  const campaign=await fetch(`${origin}/santiago`); assert.equal(campaign.status,200); assert.match(await campaign.text(),/Santiago/);
  await store.deleteCampaign("santiago");const deletedCampaign=await fetch(`${origin}/santiago`);assert.equal(deletedCampaign.status,404);assert.match(await deletedCampaign.text(),/Campaña no disponible/);
  const health=await fetch(`${origin}/health`); assert.equal(health.status,200); assert.equal((await health.json()).product,"aguaincendio");
  assert.deepEqual(calls,[`${lovableOrigin}/`]);
});

test("muestra un respaldo neutro si Lovable no está disponible", async (context) => {
  const store=new AguaMemoryStore(1); const lovableOrigin="https://termometro-politico-nuevo-leon.lovable.app";
  const siteFetch=async()=>new Response("Datos DEMO: 41% aprueba y 37% reprueba",{status:503,headers:{"content-type":"text/html"}});
  const config={production:true,publicOrigin:"https://aguaincendio.mx",siteOrigin:lovableOrigin,adminPasswordHash:"",sessionSecret:"",syncSecret:"",autoGenerateVideo:false};
  const app=createAguaApp({config,store,robot:{async sync(){return{};}},siteFetch}); const server=app.listen(0,"127.0.0.1"); context.after(()=>server.close()); await once(server,"listening"); const origin=`http://127.0.0.1:${server.address().port}`;
  const response=await fetch(`${origin}/encuestas`); assert.equal(response.status,503); assert.equal(response.headers.get("cache-control"),"no-store"); assert.equal(response.headers.get("retry-after"),"60");
  const html=await response.text(); assert.match(html,/Volvemos en un momento/); assert.doesNotMatch(html,/DEMO|41%|37%/);
});

test("enruta los dominios de AguaIncendio y conserva la ruta de campaña", () => {
  assert.equal(isAguaHost("aguaincendio.mx"), true);
  assert.equal(isAguaHost("www.aguaincendio.com.mx"), true);
  assert.equal(isAguaHost("allyagentia.com.mx"), false);
  assert.equal(isAguaAlias("aguaincendio.com"), true);
  assert.equal(isAguaAlias("aguaincendio.mx"), false);
  assert.equal(canonicalAguaUrl({ url: "/monterrey?src=facebook" }), "https://aguaincendio.mx/monterrey?src=facebook");
});

test("listener procesa cambios y genera video sólo una vez", async () => {
  const store=new AguaMemoryStore(1); let generations=0;
  const drive={async list(id){return id==="root"?[{id:"city",name:"Santiago",mimeType:"application/vnd.google-apps.folder"}]:[
    {id:"a",name:"juan_perez.jpg",mimeType:"image/jpeg",md5Checksum:"1"},{id:"b",name:"pedro_fernandez.png",mimeType:"image/png",md5Checksum:"2"},{id:"c",name:"sofia_martinez.webp",mimeType:"image/webp",md5Checksum:"3"}
  ];},async download(id){return Buffer.from(`image-${id}`);}};
  const video={async generate(input){generations+=1;assert.deepEqual(Object.keys(input),["slug","prompt","references"]);assert.equal(input.slug,"santiago");assert.equal(input.references.length,4);assert.equal(input.prompt.includes("Juan Perez"),false);return Buffer.from("video");}};
  const robot=new AguaRobot({config:{driveRootFolderId:"root",autoGenerateVideo:true,geminiApiKey:"configured"},store,drive,video});
  const first=await robot.sync(); assert.deepEqual(first.processed,["santiago"]); assert.deepEqual(first.generated,["santiago"]);
  assert.deepEqual((await robot.sync()).unchanged,["santiago"]); assert.equal(generations,1); assert.equal((await store.getVideo("santiago")).bytes.toString(),"video");
});

test("listener registra todas las páginas antes de generar videos en serie", async () => {
  const store=new AguaMemoryStore(); const folders=["Santiago","Saltillo"];
  const drive={async list(id){if(id==="root")return folders.map((name,index)=>({id:`city-${index}`,name,mimeType:"application/vnd.google-apps.folder"}));return [
    {id:`${id}-a`,name:"persona_uno.png",mimeType:"image/png",md5Checksum:"1"},
    {id:`${id}-b`,name:"persona_dos.png",mimeType:"image/png",md5Checksum:"2"}
  ];},async download(id){return Buffer.from(`image-${id}`);}};
  const video={async generate(){assert.ok(await store.getCampaign("santiago"));assert.ok(await store.getCampaign("saltillo"));return Buffer.from("video");}};
  const robot=new AguaRobot({config:{driveRootFolderId:"root",autoGenerateVideo:true,geminiApiKey:"configured"},store,drive,video});
  const result=await robot.sync(); assert.deepEqual(result.processed,["santiago","saltillo"]); assert.deepEqual(result.generated,["santiago","saltillo"]);
});

test("listener detecta archivos renombrados y conserva sus votos", async () => {
  const store=new AguaMemoryStore(1); let corrected=false;
  const drive={async list(id){if(id==="root")return[{id:"city",name:"Gobernatura",mimeType:"application/vnd.google-apps.folder"}];return corrected?[
    {id:"a",name:"Félix Arratia.png",mimeType:"image/png",md5Checksum:"1"},{id:"b",name:"Héctor García.png",mimeType:"image/png",md5Checksum:"2"},{id:"c",name:"Mariana Rodríguez.png",mimeType:"image/png",md5Checksum:"3"}
  ]:[{id:"a",name:"felix.png",mimeType:"image/png",md5Checksum:"1"},{id:"b",name:"hector.png",mimeType:"image/png",md5Checksum:"2"},{id:"c",name:"mariana.png",mimeType:"image/png",md5Checksum:"3"}];},async download(id){return Buffer.from(`image-${id}`);}};
  const robot=new AguaRobot({config:{driveRootFolderId:"root",autoGenerateVideo:false},store,drive,video:null});
  assert.deepEqual((await robot.sync()).processed,["gubernatura"]); await store.setVideo("gubernatura",Buffer.from("previous-video")); assert.equal(await store.incrementVote("gubernatura","mariana","voter-one"),"recorded");
  corrected=true; assert.deepEqual((await robot.sync()).processed,["gubernatura"]);
  const campaign=await store.getCampaign("gubernatura"); assert.deepEqual(campaign.candidates.map((item)=>item.name),["Félix Arratia","Héctor García","Mariana Rodríguez"]);
  assert.equal(campaign.videoStatus,"pending"); assert.equal(campaign.hasVideo,true); assert.equal((await store.getVideo("gubernatura")).bytes.toString(),"previous-video");
  const results=await store.getPublicResults("gubernatura"); assert.equal(results.totalVotes,1); assert.equal(results.candidates.find((item)=>item.key==="mariana-rodriguez").count,1);
});

test("listener migra el endpoint al renombrar una carpeta y conserva sus datos", async () => {
  const store=new AguaMemoryStore(1); let folderName="Santa Catarina_PRIAN";
  const drive={async list(id){return id==="root"?[{id:"stable-folder",name:folderName,mimeType:"application/vnd.google-apps.folder"}]:[
    {id:"a",name:"Fernando Margain.png",mimeType:"image/png",md5Checksum:"1"},
    {id:"b",name:"Lorena De La Garza.png",mimeType:"image/png",md5Checksum:"2"}
  ];},async download(id){return Buffer.from(`image-${id}`);}};
  const robot=new AguaRobot({config:{driveRootFolderId:"root",autoGenerateVideo:false},store,drive,video:null});
  assert.deepEqual((await robot.sync()).processed,["santa-catarina-prian"]);
  await store.setVideo("santa-catarina-prian",Buffer.from("existing-video"));
  await store.updateCampaignContent("santa-catarina-prian",{h1:"Careo local",canonicalUrl:"https://aguaincendio.mx/santa-catarina-prian",closesAt:"2099-12-31T23:59:00-06:00"});
  assert.equal(await store.incrementVote("santa-catarina-prian","fernando-margain","voter-one"),"recorded");
  await store.incrementTraffic("santa-catarina-prian","whatsapp","2026-12-05");
  folderName="Monterrey_PRIAN";
  const renamed=await robot.sync(); assert.deepEqual(renamed.renamed,[{from:"santa-catarina-prian",to:"monterrey-prian"}]); assert.deepEqual(renamed.generated,[]);
  assert.equal(await store.getCampaign("santa-catarina-prian"),null);
  const campaign=await store.getCampaign("monterrey-prian"); assert.equal(campaign.cityName,"Monterrey PRIAN"); assert.equal(campaign.content.h1,"Careo local"); assert.equal(campaign.content.canonicalUrl,"https://aguaincendio.mx/monterrey-prian"); assert.equal(campaign.videoStatus,"ready");
  assert.equal((await store.getVideo("monterrey-prian")).bytes.toString(),"existing-video");
  assert.equal((await store.getPublicResults("monterrey-prian")).totalVotes,1); assert.equal((await store.getSummary("monterrey-prian")).totalVisits,1);
  assert.equal(await store.incrementVote("monterrey-prian","lorena-de-la-garza","voter-one"),"duplicate");
});

test("listener reintenta un video fallido aunque las imágenes no cambien", async () => {
  const store=new AguaMemoryStore(1); let attempts=0;
  const drive={async list(id){return id==="root"?[{id:"city",name:"Monterrey",mimeType:"application/vnd.google-apps.folder"}]:[
    {id:"a",name:"mike_flores.jpeg",mimeType:"image/jpeg",md5Checksum:"1"},{id:"b",name:"lorena_de_la_garza.jpg",mimeType:"image/jpeg",md5Checksum:"2"}
  ];},async download(id){return Buffer.from(`image-${id}`);}};
  const video={async generate(){attempts+=1;if(attempts===1)throw new Error("fallo temporal");return Buffer.from("video");}};
  const robot=new AguaRobot({config:{driveRootFolderId:"root",autoGenerateVideo:true,geminiApiKey:"configured"},store,drive,video});
  const failed=await robot.sync(); assert.equal(failed.failed.length,1); assert.equal((await store.getCampaign("monterrey")).videoStatus,"failed");
  const retried=await robot.sync(); assert.deepEqual(retried.generated,["monterrey"]); assert.equal(attempts,2); assert.equal((await store.getCampaign("monterrey")).videoStatus,"ready");
});

test("listener puede generar el respaldo local aunque falte una clave externa", async () => {
  const store=new AguaMemoryStore(1); let attempts=0;
  const drive={async list(id){return id==="root"?[{id:"city",name:"Gobernatura",mimeType:"application/vnd.google-apps.folder"}]:[
    {id:"a",name:"1_Félix Arratia.png",mimeType:"image/png",md5Checksum:"1"},{id:"b",name:"2_Mariana Rodríguez.png",mimeType:"image/png",md5Checksum:"2"},{id:"c",name:"3_Héctor García.png",mimeType:"image/png",md5Checksum:"3"}
  ];},async download(id){return Buffer.from(`image-${id}`);}};
  const video={async generate(){attempts+=1;return Buffer.from("montage");}};
  const robot=new AguaRobot({config:{driveRootFolderId:"root",autoGenerateVideo:true},store,drive,video});
  const result=await robot.sync(); assert.deepEqual(result.processed,["gubernatura"]); assert.deepEqual(result.generated,["gubernatura"]); assert.equal(attempts,1); assert.equal((await store.getCampaign("gubernatura")).videoStatus,"ready");
});

test("actualiza Gobernatura a Gubernatura sin regenerar el video", async () => {
  const store=new AguaMemoryStore(1); const candidates=[
    {key:"1-felix-arratia",name:"Félix Arratia",fileId:"a",sourceName:"1_Félix Arratia.png",mimeType:"image/png",imageData:Buffer.from("a"),order:0},
    {key:"2-mariana-rodriguez",name:"Mariana Rodríguez",fileId:"b",sourceName:"2_Mariana Rodríguez.png",mimeType:"image/png",imageData:Buffer.from("b"),order:1},
    {key:"3-hector-garcia",name:"Héctor García",fileId:"c",sourceName:"3_Héctor García.png",mimeType:"image/png",imageData:Buffer.from("c"),order:2}
  ];
  await store.upsertCampaign({slug:"gubernatura",cityName:"Gubernatura",folderId:"folder",assetFingerprint:"fingerprint-anterior",candidates});
  await store.setVideo("gubernatura",Buffer.from("video-existente"));
  let generations=0; const drive={async list(id){return id==="root"?[{id:"folder",name:"Gobernatura",mimeType:"application/vnd.google-apps.folder"}]:candidates.map((item)=>({id:item.fileId,name:item.sourceName,mimeType:item.mimeType,md5Checksum:item.fileId}));},async download(id){return Buffer.from(id);}};
  const video={async generate(){generations+=1;return Buffer.from("video-nuevo");}};
  const robot=new AguaRobot({config:{driveRootFolderId:"root",autoGenerateVideo:true,geminiApiKey:"configured"},store,drive,video});
  const result=await robot.sync(); assert.deepEqual(result.processed,["gubernatura"]); assert.deepEqual(result.generated,[]); assert.equal(generations,0);
  const campaign=await store.getCampaign("gubernatura"); assert.equal(campaign.videoStatus,"ready"); assert.equal((await store.getVideo("gubernatura")).bytes.toString(),"video-existente");
});

test("avisa una sola vez por el mismo fallo y confirma la recuperación", async () => {
  const store=new AguaMemoryStore(1); let attempts=0; const failed=[]; const recovered=[];
  const drive={async list(id){return id==="root"?[{id:"city",name:"Monterrey",mimeType:"application/vnd.google-apps.folder"}]:[
    {id:"a",name:"mike_flores.jpeg",mimeType:"image/jpeg",md5Checksum:"1"},{id:"b",name:"lorena_de_la_garza.jpg",mimeType:"image/jpeg",md5Checksum:"2"}
  ];},async download(id){return Buffer.from(`image-${id}`);}};
  const video={async generate(){attempts+=1;if(attempts<3)throw new Error("Gemini sin capacidad");return Buffer.from("video");}};
  const notifier={enabled:true,async videoFailed(event){failed.push(event);},async videoRecovered(event){recovered.push(event);}};
  const robot=new AguaRobot({config:{driveRootFolderId:"root",autoGenerateVideo:true,geminiApiKey:"configured"},store,drive,video,notifier});
  assert.equal((await robot.sync()).failed.length,1);
  assert.equal((await robot.sync()).failed.length,1);
  assert.deepEqual((await robot.sync()).generated,["monterrey"]);
  assert.equal(failed.length,1); assert.equal(failed[0].cityName,"Monterrey"); assert.match(failed[0].reason,/Gemini sin capacidad/);
  assert.equal(recovered.length,1); assert.equal(recovered[0].slug,"monterrey"); assert.equal((await store.getCampaign("monterrey")).videoAlertKey,null);
});
