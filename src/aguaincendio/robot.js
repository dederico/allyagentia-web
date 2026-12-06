import crypto from "node:crypto";
import fs from "node:fs/promises";
import { FOLDER } from "./drive.js";
import { isLogo, validateFolder } from "./naming.js";
import { PROMPT_VERSION, videoPrompt } from "./prompt.js";

const LOGO_PATH = new URL("../../public/aguaincendio/logo.jpg", import.meta.url);
function digest(value) { return crypto.createHash("sha256").update(value).digest("hex"); }
function legacyFingerprint(campaign,logo) { return digest(`${PROMPT_VERSION}|official-logo-1|${campaign.cityName}|${campaign.candidates.map((item)=>`${item.fileId}:${item.checksum}`).join("|")}|${logo?.id||""}:${logo?.md5Checksum||logo?.modifiedTime||""}`); }
function fingerprint(campaign,logo) { return digest(`${PROMPT_VERSION}|official-logo-1|${campaign.cityName}|${campaign.candidates.map((item)=>`${item.fileId}:${item.sourceName}:${item.key}:${item.checksum}`).join("|")}|${logo?.id||""}:${logo?.md5Checksum||logo?.modifiedTime||""}`); }
function sameCandidateMetadata(current,campaign) { return current?.candidates?.length===campaign.candidates.length&&campaign.candidates.every((item,index)=>{const prior=current.candidates[index];return prior?.fileId===item.fileId&&prior?.sourceName===item.sourceName&&prior?.key===item.key&&prior?.name===item.name;}); }
export class AguaRobot {
  constructor({config,store,drive,video,notifier=null}) { this.config=config;this.store=store;this.drive=drive;this.video=video;this.notifier=notifier;this.running=null; }
  #canGenerate() { return Boolean(this.video&&(this.config.geminiApiKey||(this.config.magiFallbackEnabled&&this.config.sandApiKey))); }
  async sync() { if(this.running)return this.running; this.running=this.#sync().finally(()=>{this.running=null;}); return this.running; }
  async #sync() {
    const root=await this.drive.list(this.config.driveRootFolderId); const rootLogo=root.find(isLogo)||null; const report={processed:[],generated:[],renamed:[],unchanged:[],invalid:[],failed:[],notifications:{emailEnabled:Boolean(this.notifier?.enabled)}}; const slugs=new Set(); const generationQueue=[];
    for(const folder of root.filter((item)=>item.mimeType===FOLDER)) try {
      const validation=validateFolder(folder,await this.drive.list(folder.id)); if(!validation.valid){report.invalid.push({folder:folder.name,reason:validation.reason});continue;}
      const campaign=validation.campaign; if(slugs.has(campaign.slug)){report.invalid.push({folder:folder.name,reason:"Otra carpeta produce la misma URL."});continue;} slugs.add(campaign.slug);
      const logo=campaign.logo||rootLogo; campaign.assetFingerprint=fingerprint(campaign,logo); let current=await this.store.getCampaign(campaign.slug);
      if(!current){const previousSlug=await this.store.findCampaignSlugByFolderId(campaign.folderId);if(previousSlug&&previousSlug!==campaign.slug){await this.store.renameCampaign(previousSlug,campaign.slug,campaign.cityName);report.renamed.push({from:previousSlug,to:campaign.slug});current=await this.store.getCampaign(campaign.slug);}}
      const unchanged=current?.assetFingerprint===campaign.assetFingerprint||(current?.assetFingerprint===legacyFingerprint(campaign,logo)&&sameCandidateMetadata(current,campaign));
      if(unchanged){
        if(current.videoStatus!=="ready"&&this.config.autoGenerateVideo&&this.#canGenerate())generationQueue.push({slug:campaign.slug,folder:folder.name});
        else { if(current.videoStatus==="ready"&&current.videoAlertKey)await this.#notifyRecovery(current); report.unchanged.push(campaign.slug); }
        continue;
      }
      const identityOnly=Boolean(current?.hasVideo&&current.folderId===campaign.folderId&&sameCandidateMetadata(current,campaign));
      for(const candidate of campaign.candidates) candidate.imageData=await this.drive.download(candidate.fileId);
      campaign.logoData=logo?await this.drive.download(logo.id):await fs.readFile(LOGO_PATH); campaign.logoMime=logo?.mimeType||"image/jpeg";
      const result=await this.store.upsertCampaign(campaign); report.processed.push(campaign.slug);
      if(identityOnly){await this.store.setVideoStatus(campaign.slug,"ready");}
      else if(result.changed&&this.config.autoGenerateVideo&&this.#canGenerate())generationQueue.push({slug:campaign.slug,folder:folder.name});
    } catch(error) { report.failed.push({folder:folder.name,reason:error.message}); }
    for(const item of generationQueue)try { await this.generate(item.slug); report.generated.push(item.slug); }
    catch(error) { report.failed.push({folder:item.folder,reason:error.message}); }
    return report;
  }
  async generate(slug) { const assets=await this.store.generationAssets(slug); if(!assets)throw new Error("Campaña no encontrada."); await this.store.setVideoStatus(slug,"generating"); try { const bytes=await this.video.generate({prompt:videoPrompt(assets.campaign),references:assets.references}); await this.store.setVideo(slug,bytes); await this.#notifyRecovery(assets.campaign); return {slug,status:"ready"}; } catch(error) { await this.store.setVideoStatus(slug,"failed",error.message.slice(0,1000)); await this.#notifyFailure(assets.campaign,error); throw error; } }
  async #notifyFailure(campaign,error) {
    if(!this.notifier?.enabled)return;
    const reason=String(error?.message||error).slice(0,1000); const key=crypto.createHash("sha256").update(`${campaign.assetFingerprint}|${reason}`).digest("hex");
    const current=await this.store.getCampaign(campaign.slug); if(current?.videoAlertKey===key)return;
    try { await this.notifier.videoFailed({slug:campaign.slug,cityName:campaign.cityName,reason,occurredAt:new Date().toISOString()}); await this.store.setVideoAlertKey(campaign.slug,key); }
    catch(alertError){console.error("aguaincendio_alert_failed",{slug:campaign.slug,message:alertError.message});}
  }
  async #notifyRecovery(campaign) {
    if(!this.notifier?.enabled||!campaign.videoAlertKey)return;
    try { await this.notifier.videoRecovered({slug:campaign.slug,cityName:campaign.cityName,occurredAt:new Date().toISOString()}); await this.store.setVideoAlertKey(campaign.slug,null); }
    catch(alertError){console.error("aguaincendio_recovery_alert_failed",{slug:campaign.slug,message:alertError.message});}
  }
}
