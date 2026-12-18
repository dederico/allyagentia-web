import pg from "pg";

function publicResults(campaign, candidates) {
  const totalVotes = candidates.reduce((sum, item) => sum + Number(item.count), 0);
  return { campaign: { slug: campaign.slug, cityName: campaign.cityName }, totalVotes,
    candidates: candidates.map((item) => ({ key: item.key, name: item.name, count: Number(item.count), percentage: totalVotes ? Number((Number(item.count) / totalVotes * 100).toFixed(1)) : 0 })) };
}

function summary(campaign, candidates, trafficRows, threshold) {
  const results = publicResults(campaign, candidates); const { totalVotes } = results;
  const sources = new Map(); const days = new Map();
  for (const row of trafficRows) { sources.set(row.source, (sources.get(row.source) || 0) + Number(row.count)); days.set(row.day, (days.get(row.day) || 0) + Number(row.count)); }
  const totalVisits = [...sources.values()].reduce((sum, count) => sum + count, 0);
  const visible = [...sources].map(([source, count]) => ({ source, count })).filter((row) => row.count >= threshold).sort((a, b) => b.count - a.count);
  const hidden = totalVisits - visible.reduce((sum, row) => sum + row.count, 0); if (hidden) visible.push({ source: "otros", count: hidden });
  return { ...results, totalVisits,
    trafficBySource: visible, dailyTraffic: [...days].map(([day, count]) => ({ day, count })).sort((a, b) => a.day.localeCompare(b.day)), trafficThreshold: threshold };
}

function integritySummary(candidates, receiptRows) {
  const receipts = new Map(receiptRows.map((row) => [row.key || row.candidate_key, { count: Number(row.count), protected: Number(row.protected_count || row.protected || 0) }]));
  const rows = candidates.map((item) => {
    const total = Number(item.count || 0);
    const rawTotal = Number(item.rawCount ?? total);
    const adjustment = Number(item.adjustment || 0);
    const receipt = receipts.get(item.key) || { count: 0, protected: 0 };
    return { key: item.key, name: item.name, total, rawTotal, adjustment, receiptBacked: receipt.count, ballotProtected: receipt.protected, legacyUnverified: Math.max(0, rawTotal - receipt.count) };
  });
  return {
    rawVotes: rows.reduce((sum, item) => sum + item.rawTotal, 0),
    adjustmentVotes: rows.reduce((sum, item) => sum + item.adjustment, 0),
    receiptBackedVotes: rows.reduce((sum, item) => sum + item.receiptBacked, 0),
    ballotProtectedVotes: rows.reduce((sum, item) => sum + item.ballotProtected, 0),
    legacyUnverifiedVotes: rows.reduce((sum, item) => sum + item.legacyUnverified, 0),
    candidates: rows
  };
}

function securitySummary(campaign, events, windowHours = 24) {
  const cutoff=Date.now()-windowHours*60*60*1000;
  const recent=events.filter((item)=>new Date(item.minute).getTime()>=cutoff);
  const totalAttempts=recent.reduce((sum,item)=>sum+Number(item.count),0);
  const accepted=recent.filter((item)=>item.outcome==="accepted").reduce((sum,item)=>sum+Number(item.count),0);
  const byOutcome=new Map(),byTarget=new Map(),bySignature=new Map(),byHour=new Map();
  const names=new Map(campaign.candidates.map((item)=>[item.key,item.name]));
  let lastSeen=null;
  for(const item of recent){
    const count=Number(item.count);byOutcome.set(item.outcome,(byOutcome.get(item.outcome)||0)+count);
    const target=item.candidateKey||"";byTarget.set(target,(byTarget.get(target)||0)+count);
    const signature=bySignature.get(item.agentHash)||{id:String(item.agentHash).slice(0,12),clientFamily:item.clientFamily,attempts:0,networks:new Set(),lastSeen:null};signature.attempts+=count;signature.networks.add(item.networkHash);signature.lastSeen=!signature.lastSeen||new Date(item.lastSeen)>new Date(signature.lastSeen)?item.lastSeen:signature.lastSeen;bySignature.set(item.agentHash,signature);
    const hour=new Date(item.minute);hour.setUTCMinutes(0,0,0);const hourKey=hour.toISOString();const point=byHour.get(hourKey)||{hour:hourKey,attempts:0,blocked:0};point.attempts+=count;if(item.outcome!=="accepted")point.blocked+=count;byHour.set(hourKey,point);
    if(!lastSeen||new Date(item.lastSeen)>new Date(lastSeen))lastSeen=item.lastSeen;
  }
  return {windowHours,totalAttempts,accepted,blocked:totalAttempts-accepted,activeSignatures:bySignature.size,lastSeen,
    outcomes:[...byOutcome].map(([outcome,count])=>({outcome,count})).sort((a,b)=>b.count-a.count),
    targets:[...byTarget].map(([key,count])=>({key,name:names.get(key)||"Sin opción",count})).sort((a,b)=>b.count-a.count),
    signatures:[...bySignature.values()].map((item)=>({...item,networks:item.networks.size})).sort((a,b)=>b.attempts-a.attempts).slice(0,20),
    timeline:[...byHour.values()].sort((a,b)=>a.hour.localeCompare(b.hour))};
}

export class AguaMemoryStore {
  constructor(threshold = 20) { this.kind = "memory"; this.threshold = threshold; this.campaigns = new Map(); this.content = new Map(); this.votes = new Map(); this.adjustments = new Map(); this.voters = new Map(); this.ballots = new Map(); this.networkLimits = new Map(); this.traffic = new Map(); this.securityEvents = new Map(); }
  async getCampaign(slug) { const item = this.campaigns.get(slug); return item?.status === "active" ? structuredClone({ ...item, content: this.content.get(slug)||{}, logoData: undefined, videoData: undefined, hasVideo: Boolean(item.videoData), videoPath: item.videoData ? `/api/aguaincendio/campaigns/${item.slug}/video` : null, candidates: item.candidates.map(({ imageData, ...candidate }) => ({...candidate,imagePath:`/api/aguaincendio/campaigns/${item.slug}/images/${candidate.key}`})) }) : null; }
  async isCampaignDeleted(slug) { return this.campaigns.get(slug)?.status==="deleted"; }
  async listCampaigns() { return (await Promise.all([...this.campaigns.keys()].map((slug) => this.getCampaign(slug)))).filter(Boolean); }
  async findCampaignSlugByFolderId(folderId) { return [...this.campaigns].find(([,item])=>item.folderId===folderId)?.[0]||null; }
  async renameCampaign(oldSlug,newSlug,cityName) {
    const item=this.campaigns.get(oldSlug); if(!item)return false;
    if(oldSlug!==newSlug&&this.campaigns.has(newSlug))throw new Error(`La URL ${newSlug} ya pertenece a otra campaña.`);
    this.campaigns.delete(oldSlug); this.campaigns.set(newSlug,{...item,slug:newSlug,cityName,status:item.status==="deleted"?"deleted":"active"});
    const content=this.content.get(oldSlug); if(content){const nextContent={...content};if(content.canonicalUrl===`https://aguaincendio.mx/${oldSlug}`)nextContent.canonicalUrl=`https://aguaincendio.mx/${newSlug}`;this.content.delete(oldSlug);this.content.set(newSlug,nextContent);}
    for(const [id,count] of [...this.votes])if(id.startsWith(`${oldSlug}|`)){this.votes.delete(id);this.votes.set(`${newSlug}${id.slice(oldSlug.length)}`,count);}
    for(const [id,count] of [...this.adjustments])if(id.startsWith(`${oldSlug}|`)){this.adjustments.delete(id);this.adjustments.set(`${newSlug}${id.slice(oldSlug.length)}`,count);}
    for(const [id,value] of [...this.voters])if(id.startsWith(`${oldSlug}|`)){this.voters.delete(id);this.voters.set(`${newSlug}${id.slice(oldSlug.length)}`,value);}
    for(const ballot of this.ballots.values())if(ballot.slug===oldSlug)ballot.slug=newSlug;
    for(const [id,count] of [...this.traffic]){const [day,slug,source]=id.split("|");if(slug===oldSlug){this.traffic.delete(id);this.traffic.set(`${day}|${newSlug}|${source}`,count);}}
    for(const [id,event] of [...this.securityEvents])if(event.campaignSlug===oldSlug){this.securityEvents.delete(id);event.campaignSlug=newSlug;this.securityEvents.set(id.replace(`|${oldSlug}|`,`|${newSlug}|`),event);}
    return true;
  }
  async upsertCampaign(campaign) { const prior = this.campaigns.get(campaign.slug); if(prior?.status==="deleted")return {changed:false,deleted:true};const changed = !prior || prior.assetFingerprint !== campaign.assetFingerprint; for (const item of campaign.candidates) { const previous=prior?.candidates.find((candidate)=>candidate.fileId===item.fileId); if(previous&&previous.key!==item.key){const oldId=`${campaign.slug}|${previous.key}`,newId=`${campaign.slug}|${item.key}`,count=this.votes.get(oldId)||0,adjustment=this.adjustments.get(oldId)||0;if(count)this.votes.set(newId,(this.votes.get(newId)||0)+count);if(adjustment)this.adjustments.set(newId,(this.adjustments.get(newId)||0)+adjustment);this.votes.delete(oldId);this.adjustments.delete(oldId);} } this.campaigns.set(campaign.slug, { ...campaign, status: "active", videoStatus: changed ? "pending" : prior?.videoStatus || "pending", videoData: prior?.videoData||null, generationError: changed ? null : prior?.generationError, videoAlertKey: prior?.videoAlertKey || null }); return { changed }; }
  async archiveCampaign(slug) { const item=this.campaigns.get(slug); if(!item||item.status==="paused")return false; item.status="paused"; return true; }
  async deleteCampaign(slug) { const item=this.campaigns.get(slug);if(!item||item.status!=="active")return false;item.status="deleted";return true; }
  async generationAssets(slug) { const item = this.campaigns.get(slug); return item?.status === "active" ? { campaign: await this.getCampaign(slug), references: [...item.candidates.map((candidate) => ({ bytes: candidate.imageData, mimeType: candidate.mimeType })), { bytes: item.logoData, mimeType: item.logoMime }] } : null; }
  async setVideoStatus(slug, status, error = null) { const item = this.campaigns.get(slug); if (item) { item.videoStatus = status; item.generationError = error; } }
  async setVideo(slug, bytes) { const item = this.campaigns.get(slug); if (!item || item.status !== "active") return false; item.videoStatus = "ready"; item.videoData = bytes; item.generationError = null; return true; }
  async setVideoAlertKey(slug, key) { const item = this.campaigns.get(slug); if (item) item.videoAlertKey = key; }
  async getVideo(slug) { const item = this.campaigns.get(slug); return item?.status === "active" && item?.videoData ? { bytes: item.videoData, mimeType: "video/mp4" } : null; }
  async getImage(slug, key) { const campaign=this.campaigns.get(slug); const item = campaign?.status === "active" ? campaign?.candidates.find((candidate) => candidate.key === key) : null; return item ? { bytes: item.imageData, mimeType: item.mimeType } : null; }
  async incrementVote(slug, key, voterHash, metadata={}) { const campaign=this.campaigns.get(slug); if (campaign?.status !== "active" || !campaign?.candidates.some((item) => item.key === key)) return "invalid"; const voterId=`${slug}|${voterHash}`; if(this.voters.has(voterId))return "duplicate"; this.voters.set(voterId,{candidateKey:key,createdAt:metadata.createdAt||new Date().toISOString(),verificationVersion:metadata.verificationVersion||1}); const id = `${slug}|${key}`; this.votes.set(id, (this.votes.get(id) || 0) + 1); return "recorded"; }
  async hasVoted(slug, voterHash) { return this.voters.has(`${slug}|${voterHash}`); }
  async issueBallot(slug,{tokenHash,voterHash,source,day,expiresAt}) { const campaign=this.campaigns.get(slug); if(!campaign||campaign.status!=="active")return false; this.ballots.set(tokenHash,{slug,voterHash,expiresAt:new Date(expiresAt).getTime(),usedAt:null}); await this.incrementTraffic(slug,source,day); return true; }
  async castBallotVote(slug,key,{tokenHash,voterHash,networkHash,maxVotesPerNetworkHour=12}) { const ballot=this.ballots.get(tokenHash); if(!ballot||ballot.slug!==slug||ballot.usedAt||ballot.expiresAt<=Date.now()||ballot.voterHash!==voterHash)return "invalid_ballot"; const campaign=this.campaigns.get(slug); if(!campaign?.candidates.some((item)=>item.key===key))return "invalid"; ballot.usedAt=Date.now(); if(this.voters.has(`${slug}|${voterHash}`)){this.ballots.delete(tokenHash);return "duplicate";}const windowStart=new Date();windowStart.setMinutes(0,0,0);const limitId=`${slug}|${windowStart.toISOString()}|${networkHash}`,used=this.networkLimits.get(limitId)||0;if(used>=maxVotesPerNetworkHour){ballot.usedAt=null;return "throttled";}this.networkLimits.set(limitId,used+1);this.ballots.delete(tokenHash);return this.incrementVote(slug,key,voterHash,{verificationVersion:2}); }
  async updateCampaignContent(slug, patch) { if(this.campaigns.get(slug)?.status!=="active")return null; const content={...(this.content.get(slug)||{})}; for(const [key,value] of Object.entries(patch)){if(value===null)delete content[key];else content[key]=value;} this.content.set(slug,content); return structuredClone(content); }
  async incrementTraffic(slug, source, day) { if (this.campaigns.get(slug)?.status!=="active") return false; const id = `${day}|${slug}|${source}`; this.traffic.set(id, (this.traffic.get(id) || 0) + 1); return true; }
  voteRow(slug,item) { const id=`${slug}|${item.key}`,rawCount=this.votes.get(id)||0,adjustment=this.adjustments.get(id)||0;return {...item,rawCount,adjustment,count:rawCount+adjustment}; }
  async getPublicResults(slug) { const campaign = await this.getCampaign(slug); if (!campaign) return null; return publicResults(campaign, campaign.candidates.map((item) => this.voteRow(slug,item))); }
  async getSummary(slug) { const campaign = await this.getCampaign(slug); if (!campaign) return null; const candidates = campaign.candidates.map((item) => this.voteRow(slug,item)); const trafficRows = [...this.traffic].filter(([id]) => id.split("|")[1] === slug).map(([id, count]) => { const [day,,source] = id.split("|"); return { day, source, count }; }); const receiptCounts=new Map(); for(const [id,item] of this.voters){if(!id.startsWith(`${slug}|`))continue;const row=receiptCounts.get(item.candidateKey)||{count:0,protected:0};row.count+=1;if(item.verificationVersion>=2)row.protected+=1;receiptCounts.set(item.candidateKey,row);} return {...summary(campaign,candidates,trafficRows,this.threshold),integrity:integritySummary(candidates,[...receiptCounts].map(([key,value])=>({key,...value})))}; }
  async recordSecurityEvent(slug,event) { if(!this.campaigns.has(slug))return false;const minute=new Date(event.occurredAt||Date.now());minute.setUTCSeconds(0,0);const key=`${minute.toISOString()}|${slug}|${event.outcome}|${event.candidateKey||""}|${event.networkHash}|${event.agentHash}`;const current=this.securityEvents.get(key);if(current){current.count+=1;current.lastSeen=event.occurredAt||new Date().toISOString();}else this.securityEvents.set(key,{minute:minute.toISOString(),campaignSlug:slug,outcome:event.outcome,candidateKey:event.candidateKey||"",networkHash:event.networkHash,agentHash:event.agentHash,clientFamily:event.clientFamily,count:1,lastSeen:event.occurredAt||new Date().toISOString()});return true; }
  async getSecuritySummary(slug) { const campaign=await this.getCampaign(slug);if(!campaign)return null;return securitySummary(campaign,[...this.securityEvents.values()].filter((item)=>item.campaignSlug===slug)); }
  async cleanupVoteSecurity() { const now=Date.now();for(const [key,item] of this.ballots)if(item.expiresAt<=now||item.usedAt)this.ballots.delete(key);this.networkLimits.clear();for(const [key,item] of this.securityEvents)if(new Date(item.minute).getTime()<now-30*24*60*60*1000)this.securityEvents.delete(key); }
  async close() {}
}

export class AguaPostgresStore {
  constructor(config) { this.kind = "postgres"; this.threshold = config.aguaincendio.trafficThreshold; this.pool = new pg.Pool({ connectionString: config.databaseUrl, ssl: config.databaseSsl ? { rejectUnauthorized: false } : false, max: 4 }); this.securityBuffer=new Map();this.securityFlushTimer=null;this.securityFlushPromise=null; }
  async check() { await this.pool.query("SELECT 1"); }
  async getCampaign(slug) {
    const campaign = await this.pool.query("SELECT c.slug,c.city_name,c.drive_folder_id,c.asset_fingerprint,c.video_status,c.generation_error,c.video_alert_key,(c.video_data IS NOT NULL) has_video,COALESCE(cc.content,'{}'::jsonb) content FROM agua_campaigns c LEFT JOIN agua_campaign_content cc ON cc.campaign_slug=c.slug WHERE c.slug=$1 AND c.status='active'", [slug]);
    if (!campaign.rowCount) return null;
    const candidates = await this.pool.query("SELECT candidate_key,display_name,source_file_id,source_filename,mime_type,display_order FROM agua_candidates WHERE campaign_slug=$1 ORDER BY display_order", [slug]);
    const row = campaign.rows[0]; return { slug: row.slug, cityName: row.city_name, folderId: row.drive_folder_id, assetFingerprint: row.asset_fingerprint, videoStatus: row.video_status, generationError: row.generation_error, videoAlertKey: row.video_alert_key, content: row.content||{},
      hasVideo: row.has_video, videoPath: row.has_video ? `/api/aguaincendio/campaigns/${row.slug}/video` : null,
      candidates: candidates.rows.map((item) => ({ key: item.candidate_key, name: item.display_name, fileId: item.source_file_id, sourceName: item.source_filename, mimeType: item.mime_type, order: item.display_order, imagePath: `/api/aguaincendio/campaigns/${row.slug}/images/${item.candidate_key}` })) };
  }
  async isCampaignDeleted(slug) { const result=await this.pool.query("SELECT 1 FROM agua_campaigns WHERE slug=$1 AND status='deleted'",[slug]);return result.rowCount===1; }
  async listCampaigns() { const result=await this.pool.query("SELECT slug FROM agua_campaigns WHERE status='active' ORDER BY city_name"); return Promise.all(result.rows.map((row)=>this.getCampaign(row.slug))); }
  async findCampaignSlugByFolderId(folderId) { const result=await this.pool.query("SELECT slug FROM agua_campaigns WHERE drive_folder_id=$1",[folderId]); return result.rowCount?result.rows[0].slug:null; }
  async renameCampaign(oldSlug,newSlug,cityName) {
    await this.flushSecurityEvents();
    const client=await this.pool.connect();
    try {
      await client.query("BEGIN");
      const original=await client.query("SELECT * FROM agua_campaigns WHERE slug=$1 FOR UPDATE",[oldSlug]);
      if(!original.rowCount){await client.query("ROLLBACK");return false;}
      if(oldSlug===newSlug){await client.query("UPDATE agua_campaigns SET city_name=$2,status=CASE WHEN status='deleted' THEN 'deleted' ELSE 'active' END,updated_at=NOW() WHERE slug=$1",[oldSlug,cityName]);await client.query("COMMIT");return true;}
      const collision=await client.query("SELECT 1 FROM agua_campaigns WHERE slug=$1",[newSlug]);
      if(collision.rowCount)throw new Error(`La URL ${newSlug} ya pertenece a otra campaña.`);
      const row=original.rows[0],temporaryFolderId=`${row.drive_folder_id}:renaming:${Date.now()}`;
      await client.query("UPDATE agua_campaigns SET drive_folder_id=$2 WHERE slug=$1",[oldSlug,temporaryFolderId]);
      await client.query(`INSERT INTO agua_campaigns(slug,city_name,drive_folder_id,asset_fingerprint,status,video_status,video_data,video_mime,logo_data,logo_mime,generation_error,created_at,updated_at,video_alert_key)
        SELECT $2,$3,$4,asset_fingerprint,CASE WHEN status='deleted' THEN 'deleted' ELSE 'active' END,video_status,video_data,video_mime,logo_data,logo_mime,generation_error,created_at,NOW(),video_alert_key FROM agua_campaigns WHERE slug=$1`,[oldSlug,newSlug,cityName,row.drive_folder_id]);
      await client.query(`INSERT INTO agua_candidates(campaign_slug,candidate_key,display_name,source_file_id,source_filename,mime_type,image_data,display_order)
        SELECT $2,candidate_key,display_name,source_file_id,source_filename,mime_type,image_data,display_order FROM agua_candidates WHERE campaign_slug=$1`,[oldSlug,newSlug]);
      await client.query("INSERT INTO agua_vote_totals(campaign_slug,candidate_key,count) SELECT $2,candidate_key,count FROM agua_vote_totals WHERE campaign_slug=$1",[oldSlug,newSlug]);
      await client.query("INSERT INTO agua_voter_receipts(campaign_slug,voter_hash,candidate_key,created_at,verification_version) SELECT $2,voter_hash,candidate_key,created_at,verification_version FROM agua_voter_receipts WHERE campaign_slug=$1",[oldSlug,newSlug]);
      await client.query("UPDATE agua_vote_adjustments SET campaign_slug=$2 WHERE campaign_slug=$1",[oldSlug,newSlug]);
      await client.query("INSERT INTO agua_traffic_totals(day,campaign_slug,source,count) SELECT day,$2,source,count FROM agua_traffic_totals WHERE campaign_slug=$1",[oldSlug,newSlug]);
      await client.query("UPDATE agua_security_event_buckets SET campaign_slug=$2 WHERE campaign_slug=$1",[oldSlug,newSlug]);
      await client.query(`INSERT INTO agua_campaign_content(campaign_slug,content,updated_at)
        SELECT $2,CASE WHEN content->>'canonicalUrl'=$3 THEN jsonb_set(content,'{canonicalUrl}',to_jsonb($4::text),true) ELSE content END,NOW()
        FROM agua_campaign_content WHERE campaign_slug=$1`,[oldSlug,newSlug,`https://aguaincendio.mx/${oldSlug}`,`https://aguaincendio.mx/${newSlug}`]);
      await client.query("DELETE FROM agua_campaigns WHERE slug=$1",[oldSlug]);
      await client.query("COMMIT"); return true;
    } catch(error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  }
  async archiveCampaign(slug) { const result=await this.pool.query("UPDATE agua_campaigns SET status='paused',updated_at=NOW() WHERE slug=$1 AND status='active' RETURNING slug",[slug]); return result.rowCount===1; }
  async deleteCampaign(slug) { await this.flushSecurityEvents();const result=await this.pool.query("UPDATE agua_campaigns SET status='deleted',updated_at=NOW() WHERE slug=$1 AND status='active' RETURNING slug",[slug]);return result.rowCount===1; }
  async upsertCampaign(campaign) {
    const client = await this.pool.connect();
    try { await client.query("BEGIN"); const existing = await client.query("SELECT asset_fingerprint,status FROM agua_campaigns WHERE slug=$1 FOR UPDATE", [campaign.slug]);if(existing.rows[0]?.status==="deleted"){await client.query("ROLLBACK");return {changed:false,deleted:true};}const changed = !existing.rowCount || existing.rows[0].asset_fingerprint !== campaign.assetFingerprint;
      const priorVotes = await client.query("SELECT c.source_file_id,c.candidate_key,COALESCE(v.count,0)::bigint count FROM agua_candidates c LEFT JOIN agua_vote_totals v USING(campaign_slug,candidate_key) WHERE c.campaign_slug=$1", [campaign.slug]);
      const votesByFile = new Map(priorVotes.rows.map((row)=>[row.source_file_id,{key:row.candidate_key,count:Number(row.count)}]));
      await client.query(`INSERT INTO agua_campaigns(slug,city_name,drive_folder_id,asset_fingerprint,status,video_status,video_data,video_mime,logo_data,logo_mime,generation_error) VALUES($1,$2,$3,$4,'active','pending',NULL,NULL,$5,$6,NULL)
        ON CONFLICT(slug) DO UPDATE SET city_name=EXCLUDED.city_name,drive_folder_id=EXCLUDED.drive_folder_id,asset_fingerprint=EXCLUDED.asset_fingerprint,status='active',logo_data=EXCLUDED.logo_data,logo_mime=EXCLUDED.logo_mime,
        video_status=CASE WHEN agua_campaigns.asset_fingerprint<>EXCLUDED.asset_fingerprint THEN 'pending' ELSE agua_campaigns.video_status END,video_data=agua_campaigns.video_data,generation_error=CASE WHEN agua_campaigns.asset_fingerprint<>EXCLUDED.asset_fingerprint THEN NULL ELSE agua_campaigns.generation_error END,updated_at=NOW()`, [campaign.slug,campaign.cityName,campaign.folderId,campaign.assetFingerprint,campaign.logoData,campaign.logoMime]);
      const keys = campaign.candidates.map((item) => item.key); await client.query("DELETE FROM agua_candidates WHERE campaign_slug=$1 AND NOT(candidate_key=ANY($2::text[]))", [campaign.slug, keys]);
      for (const item of campaign.candidates) await client.query(`INSERT INTO agua_candidates(campaign_slug,candidate_key,display_name,source_file_id,source_filename,mime_type,image_data,display_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT(campaign_slug,candidate_key) DO UPDATE SET display_name=EXCLUDED.display_name,source_file_id=EXCLUDED.source_file_id,source_filename=EXCLUDED.source_filename,mime_type=EXCLUDED.mime_type,image_data=EXCLUDED.image_data,display_order=EXCLUDED.display_order`, [campaign.slug,item.key,item.name,item.fileId,item.sourceName,item.mimeType,item.imageData,item.order]);
      for (const item of campaign.candidates) { const prior=votesByFile.get(item.fileId); if(prior&&prior.key!==item.key){if(prior.count)await client.query("INSERT INTO agua_vote_totals(campaign_slug,candidate_key,count) VALUES($1,$2,$3) ON CONFLICT(campaign_slug,candidate_key) DO UPDATE SET count=EXCLUDED.count",[campaign.slug,item.key,prior.count]);await client.query("UPDATE agua_voter_receipts SET candidate_key=$3 WHERE campaign_slug=$1 AND candidate_key=$2",[campaign.slug,prior.key,item.key]);await client.query("UPDATE agua_vote_adjustments SET candidate_key=$3 WHERE campaign_slug=$1 AND candidate_key=$2",[campaign.slug,prior.key,item.key]);} }
      await client.query("COMMIT"); return { changed };
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  }
  async generationAssets(slug) {
    const result=await this.pool.query(`SELECT a.slug,a.city_name,a.drive_folder_id,a.asset_fingerprint,a.video_status,a.generation_error,a.video_alert_key,(a.video_data IS NOT NULL) has_video,a.logo_data,a.logo_mime,COALESCE(cc.content,'{}'::jsonb) content,
      c.candidate_key,c.display_name,c.source_file_id,c.source_filename,c.mime_type,c.image_data,c.display_order
      FROM agua_campaigns a LEFT JOIN agua_campaign_content cc ON cc.campaign_slug=a.slug LEFT JOIN agua_candidates c ON c.campaign_slug=a.slug
      WHERE a.slug=$1 AND a.status='active' ORDER BY c.display_order`,[slug]);
    if(!result.rowCount)return null;
    const first=result.rows[0],rows=result.rows.filter((row)=>row.candidate_key!==null);
    const candidates=rows.map((row)=>({key:row.candidate_key,name:row.display_name,fileId:row.source_file_id,sourceName:row.source_filename,mimeType:row.mime_type,order:row.display_order,imagePath:`/api/aguaincendio/campaigns/${first.slug}/images/${row.candidate_key}`}));
    const campaign={slug:first.slug,cityName:first.city_name,folderId:first.drive_folder_id,assetFingerprint:first.asset_fingerprint,videoStatus:first.video_status,generationError:first.generation_error,videoAlertKey:first.video_alert_key,content:first.content||{},hasVideo:first.has_video,videoPath:first.has_video?`/api/aguaincendio/campaigns/${first.slug}/video`:null,candidates};
    return {campaign,references:[...rows.map((row)=>({bytes:row.image_data,mimeType:row.mime_type})),{bytes:first.logo_data,mimeType:first.logo_mime}]};
  }
  async setVideoStatus(slug, status, error = null) { await this.pool.query("UPDATE agua_campaigns SET video_status=$2,generation_error=$3,updated_at=NOW() WHERE slug=$1", [slug,status,error]); }
  async setVideo(slug, bytes) { const result=await this.pool.query("UPDATE agua_campaigns SET video_status='ready',video_data=$2,video_mime='video/mp4',generation_error=NULL,updated_at=NOW() WHERE slug=$1 AND status='active'", [slug,bytes]); return result.rowCount===1; }
  async setVideoAlertKey(slug, key) { await this.pool.query("UPDATE agua_campaigns SET video_alert_key=$2,updated_at=NOW() WHERE slug=$1", [slug,key]); }
  async getVideo(slug) { const result = await this.pool.query("SELECT video_data,video_mime FROM agua_campaigns WHERE slug=$1 AND status='active' AND video_data IS NOT NULL", [slug]); return result.rowCount ? { bytes: result.rows[0].video_data, mimeType: result.rows[0].video_mime } : null; }
  async getImage(slug,key) { const result = await this.pool.query("SELECT c.image_data,c.mime_type FROM agua_candidates c JOIN agua_campaigns a ON a.slug=c.campaign_slug WHERE c.campaign_slug=$1 AND c.candidate_key=$2 AND a.status='active'", [slug,key]); return result.rowCount ? { bytes: result.rows[0].image_data, mimeType: result.rows[0].mime_type } : null; }
  async issueBallot(slug,{tokenHash,voterHash,source,day,expiresAt}) { const client=await this.pool.connect();try{await client.query("BEGIN");await client.query("DELETE FROM agua_ballot_sessions WHERE expires_at<NOW() OR used_at IS NOT NULL");const ballot=await client.query(`INSERT INTO agua_ballot_sessions(token_hash,campaign_slug,voter_hash,expires_at)
        SELECT $2,slug,$3,$4 FROM agua_campaigns WHERE slug=$1 AND status='active' RETURNING token_hash`,[slug,tokenHash,voterHash,expiresAt]);if(!ballot.rowCount){await client.query("ROLLBACK");return false;}await client.query(`INSERT INTO agua_traffic_totals(day,campaign_slug,source,count) VALUES($1,$2,$3,1)
        ON CONFLICT(day,campaign_slug,source) DO UPDATE SET count=agua_traffic_totals.count+1`,[day,slug,source]);await client.query("COMMIT");return true;}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();} }
  async castBallotVote(slug,key,{tokenHash,voterHash,networkHash,maxVotesPerNetworkHour=12}) { const client=await this.pool.connect();try{await client.query("BEGIN");const ballot=await client.query("SELECT voter_hash,expires_at,used_at FROM agua_ballot_sessions WHERE token_hash=$1 AND campaign_slug=$2 FOR UPDATE",[tokenHash,slug]);if(!ballot.rowCount||ballot.rows[0].used_at||new Date(ballot.rows[0].expires_at)<=new Date()||ballot.rows[0].voter_hash!==voterHash){await client.query("ROLLBACK");return "invalid_ballot";}const candidate=await client.query("SELECT 1 FROM agua_candidates WHERE campaign_slug=$1 AND candidate_key=$2",[slug,key]);if(!candidate.rowCount){await client.query("ROLLBACK");return "invalid";}const existing=await client.query("SELECT 1 FROM agua_voter_receipts WHERE campaign_slug=$1 AND voter_hash=$2",[slug,voterHash]);if(existing.rowCount){await client.query("DELETE FROM agua_ballot_sessions WHERE token_hash=$1",[tokenHash]);await client.query("COMMIT");return "duplicate";}await client.query("DELETE FROM agua_network_vote_limits WHERE expires_at<NOW()");const limited=await client.query(`INSERT INTO agua_network_vote_limits(campaign_slug,window_start,network_hash,count,expires_at)
        VALUES($1,date_trunc('hour',NOW()),$2,1,date_trunc('hour',NOW())+INTERVAL '2 hours')
        ON CONFLICT(campaign_slug,window_start,network_hash) DO UPDATE SET count=agua_network_vote_limits.count+1
        WHERE agua_network_vote_limits.count<$3 RETURNING count`,[slug,networkHash,maxVotesPerNetworkHour]);if(!limited.rowCount){await client.query("ROLLBACK");return "throttled";}const receipt=await client.query(`INSERT INTO agua_voter_receipts(campaign_slug,voter_hash,candidate_key,verification_version)
        VALUES($1,$2,$3,2) ON CONFLICT(campaign_slug,voter_hash) DO NOTHING RETURNING candidate_key`,[slug,voterHash,key]);if(!receipt.rowCount){await client.query("ROLLBACK");return "duplicate";}await client.query(`INSERT INTO agua_vote_totals(campaign_slug,candidate_key,count) VALUES($1,$2,1)
        ON CONFLICT(campaign_slug,candidate_key) DO UPDATE SET count=agua_vote_totals.count+1`,[slug,key]);await client.query("DELETE FROM agua_ballot_sessions WHERE token_hash=$1",[tokenHash]);await client.query("COMMIT");return "recorded";}catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();} }
  async incrementVote(slug,key,voterHash) { const result=await this.pool.query(`WITH candidate AS (SELECT campaign_slug,candidate_key FROM agua_candidates WHERE campaign_slug=$1 AND candidate_key=$2), receipt AS (INSERT INTO agua_voter_receipts(campaign_slug,voter_hash,candidate_key) SELECT campaign_slug,$3,candidate_key FROM candidate ON CONFLICT(campaign_slug,voter_hash) DO NOTHING RETURNING campaign_slug,candidate_key), total AS (INSERT INTO agua_vote_totals(campaign_slug,candidate_key,count) SELECT campaign_slug,candidate_key,1 FROM receipt ON CONFLICT(campaign_slug,candidate_key) DO UPDATE SET count=agua_vote_totals.count+1 RETURNING count) SELECT EXISTS(SELECT 1 FROM candidate) candidate_exists,EXISTS(SELECT 1 FROM receipt) recorded`,[slug,key,voterHash]); const row=result.rows[0]; return !row.candidate_exists?"invalid":row.recorded?"recorded":"duplicate"; }
  async hasVoted(slug,voterHash) { const result=await this.pool.query("SELECT 1 FROM agua_voter_receipts WHERE campaign_slug=$1 AND voter_hash=$2",[slug,voterHash]); return result.rowCount===1; }
  async updateCampaignContent(slug,patch) { const updates=Object.fromEntries(Object.entries(patch).filter(([,value])=>value!==null)),removals=Object.entries(patch).filter(([,value])=>value===null).map(([key])=>key); const result=await this.pool.query(`INSERT INTO agua_campaign_content(campaign_slug,content) SELECT slug,$2::jsonb FROM agua_campaigns WHERE slug=$1 AND status='active' ON CONFLICT(campaign_slug) DO UPDATE SET content=(agua_campaign_content.content||EXCLUDED.content)-$3::text[],updated_at=NOW() RETURNING content`,[slug,JSON.stringify(updates),removals]); return result.rowCount?result.rows[0].content:null; }
  async incrementTraffic(slug,source,day) { const result = await this.pool.query(`INSERT INTO agua_traffic_totals(day,campaign_slug,source,count) SELECT $1,slug,$3,1 FROM agua_campaigns WHERE slug=$2 AND status='active' ON CONFLICT(day,campaign_slug,source) DO UPDATE SET count=agua_traffic_totals.count+1 RETURNING count`, [day,slug,source]); return result.rowCount === 1; }
  async getPublicResults(slug) { const campaign = await this.getCampaign(slug); if (!campaign) return null; const votes = await this.pool.query("SELECT c.candidate_key,c.display_name,COALESCE(v.raw_count,0)::bigint raw_count,COALESCE(v.adjustment,0)::bigint adjustment,COALESCE(v.count,0)::bigint count FROM agua_candidates c LEFT JOIN agua_published_vote_totals v USING(campaign_slug,candidate_key) WHERE c.campaign_slug=$1 ORDER BY c.display_order", [slug]); return publicResults(campaign, votes.rows.map((row) => ({ key: row.candidate_key,name: row.display_name,rawCount:Number(row.raw_count),adjustment:Number(row.adjustment),count:Number(row.count) }))); }
  async getSummary(slug) { const campaign = await this.getCampaign(slug); if (!campaign) return null; const votes = await this.pool.query("SELECT c.candidate_key,c.display_name,COALESCE(v.raw_count,0)::bigint raw_count,COALESCE(v.adjustment,0)::bigint adjustment,COALESCE(v.count,0)::bigint count FROM agua_candidates c LEFT JOIN agua_published_vote_totals v USING(campaign_slug,candidate_key) WHERE c.campaign_slug=$1 ORDER BY c.display_order", [slug]); const traffic = await this.pool.query("SELECT day::text,source,count::bigint FROM agua_traffic_totals WHERE campaign_slug=$1", [slug]); const receipts=await this.pool.query("SELECT candidate_key,COUNT(*)::bigint count,COUNT(*) FILTER(WHERE verification_version>=2)::bigint protected_count FROM agua_voter_receipts WHERE campaign_slug=$1 GROUP BY candidate_key",[slug]);const candidates=votes.rows.map((row)=>({key:row.candidate_key,name:row.display_name,rawCount:Number(row.raw_count),adjustment:Number(row.adjustment),count:Number(row.count)}));return {...summary(campaign,candidates,traffic.rows,this.threshold),integrity:integritySummary(candidates,receipts.rows)}; }
  async recordSecurityEvent(slug,event) { const minute=new Date(event.occurredAt||Date.now());minute.setUTCSeconds(0,0);let networkHash=event.networkHash;let key=`${minute.toISOString()}|${slug}|${event.outcome}|${event.candidateKey||""}|${networkHash}|${event.agentHash}`;if(this.securityBuffer.size>=5000&&!this.securityBuffer.has(key)){networkHash="redes-adicionales";key=`${minute.toISOString()}|${slug}|${event.outcome}|${event.candidateKey||""}|${networkHash}|${event.agentHash}`;}const current=this.securityBuffer.get(key);if(current)current.count+=1;else this.securityBuffer.set(key,{minute:minute.toISOString(),slug,outcome:event.outcome,candidateKey:event.candidateKey||"",networkHash,agentHash:event.agentHash,clientFamily:event.clientFamily,count:1});if(!this.securityFlushTimer){this.securityFlushTimer=setTimeout(()=>this.flushSecurityEvents().catch((error)=>console.error("security_flush_failed",error)),1000);this.securityFlushTimer.unref?.();}return true; }
  async flushSecurityEvents() { if(this.securityFlushPromise){await this.securityFlushPromise;if(this.securityBuffer.size)return this.flushSecurityEvents();return;}if(!this.securityBuffer.size)return;if(this.securityFlushTimer){clearTimeout(this.securityFlushTimer);this.securityFlushTimer=null;}const batch=[...this.securityBuffer.values()];this.securityBuffer.clear();const values=(key)=>batch.map((item)=>item[key]);this.securityFlushPromise=this.pool.query(`INSERT INTO agua_security_event_buckets(minute,campaign_slug,outcome,candidate_key,network_hash,agent_hash,client_family,count,last_seen)
      SELECT e.minute,c.slug,e.outcome,e.candidate_key,e.network_hash,e.agent_hash,e.client_family,e.count,NOW()
      FROM UNNEST($1::timestamptz[],$2::text[],$3::text[],$4::text[],$5::text[],$6::text[],$7::text[],$8::bigint[]) AS e(minute,campaign_slug,outcome,candidate_key,network_hash,agent_hash,client_family,count)
      JOIN agua_campaigns c ON c.slug=e.campaign_slug AND c.status='active'
      ON CONFLICT(minute,campaign_slug,outcome,candidate_key,network_hash,agent_hash)
      DO UPDATE SET count=agua_security_event_buckets.count+EXCLUDED.count,last_seen=NOW(),client_family=EXCLUDED.client_family`,[values("minute"),values("slug"),values("outcome"),values("candidateKey"),values("networkHash"),values("agentHash"),values("clientFamily"),values("count")]);try{await this.securityFlushPromise;}catch(error){for(const item of batch){const key=`${item.minute}|${item.slug}|${item.outcome}|${item.candidateKey}|${item.networkHash}|${item.agentHash}`,current=this.securityBuffer.get(key);if(current)current.count+=item.count;else this.securityBuffer.set(key,item);}throw error;}finally{this.securityFlushPromise=null;} }
  async getSecuritySummary(slug) { await this.flushSecurityEvents();const result=await this.pool.query(`WITH recent AS (
        SELECT * FROM agua_security_event_buckets WHERE campaign_slug=$1 AND minute>=NOW()-INTERVAL '24 hours'
      ), totals AS (
        SELECT COALESCE(SUM(count),0)::bigint total,COALESCE(SUM(count) FILTER(WHERE outcome='accepted'),0)::bigint accepted,COUNT(DISTINCT agent_hash)::int signatures,MAX(last_seen) last_seen FROM recent
      ), outcomes AS (
        SELECT outcome,SUM(count)::bigint count FROM recent GROUP BY outcome ORDER BY count DESC
      ), targets AS (
        SELECT r.candidate_key,COALESCE(c.display_name,'Sin opción') name,SUM(r.count)::bigint count FROM recent r LEFT JOIN agua_candidates c ON c.campaign_slug=r.campaign_slug AND c.candidate_key=r.candidate_key GROUP BY r.candidate_key,c.display_name ORDER BY count DESC
      ), signatures AS (
        SELECT LEFT(agent_hash,12) id,client_family,SUM(count)::bigint attempts,COUNT(DISTINCT network_hash)::int networks,MAX(last_seen) last_seen FROM recent GROUP BY agent_hash,client_family ORDER BY attempts DESC LIMIT 20
      ), timeline AS (
        SELECT date_trunc('hour',minute) bucket_hour,SUM(count)::bigint attempts,COALESCE(SUM(count) FILTER(WHERE outcome<>'accepted'),0)::bigint blocked FROM recent GROUP BY date_trunc('hour',minute) ORDER BY bucket_hour
      ), outcome_json AS (
        SELECT COALESCE(json_agg(json_build_object('outcome',outcome,'count',count)),'[]'::json) value FROM outcomes
      ), target_json AS (
        SELECT COALESCE(json_agg(json_build_object('key',candidate_key,'name',name,'count',count)),'[]'::json) value FROM targets
      ), signature_json AS (
        SELECT COALESCE(json_agg(json_build_object('id',id,'clientFamily',client_family,'attempts',attempts,'networks',networks,'lastSeen',last_seen)),'[]'::json) value FROM signatures
      ), timeline_json AS (
        SELECT COALESCE(json_agg(json_build_object('hour',bucket_hour,'attempts',attempts,'blocked',blocked)),'[]'::json) value FROM timeline
      )
      SELECT json_build_object('windowHours',24,'totalAttempts',t.total,'accepted',t.accepted,'blocked',t.total-t.accepted,'activeSignatures',t.signatures,'lastSeen',t.last_seen,
        'outcomes',o.value,'targets',g.value,'signatures',s.value,'timeline',l.value) summary
      FROM totals t CROSS JOIN outcome_json o CROSS JOIN target_json g CROSS JOIN signature_json s CROSS JOIN timeline_json l`,[slug]);const exists=await this.pool.query("SELECT 1 FROM agua_campaigns WHERE slug=$1 AND status='active'",[slug]);return exists.rowCount?result.rows[0].summary:null; }
  async cleanupVoteSecurity() { await this.flushSecurityEvents();await this.pool.query("DELETE FROM agua_ballot_sessions WHERE expires_at<NOW() OR used_at IS NOT NULL");await this.pool.query("DELETE FROM agua_network_vote_limits WHERE expires_at<NOW()");await this.pool.query("DELETE FROM agua_security_event_buckets WHERE minute<NOW()-INTERVAL '30 days'"); }
  async close() { await this.flushSecurityEvents();await this.pool.end(); }
}

export async function createAguaStore(config) { if (!config.databaseUrl) return new AguaMemoryStore(config.aguaincendio.trafficThreshold); const store = new AguaPostgresStore(config); await store.check(); return store; }
