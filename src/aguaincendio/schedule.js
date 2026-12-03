function timestamp(value) {
  const parsed = Date.parse(String(value || ""));
  return Number.isFinite(parsed) ? parsed : null;
}

export function campaignPhase(content = {}, now = Date.now()) {
  const opensAt = timestamp(content.opensAt);
  const closesAt = timestamp(content.closesAt);
  if (opensAt !== null && now < opensAt) return "scheduled";
  if (closesAt !== null && now >= closesAt) return "closed";
  return "open";
}

export function publicSchedule(campaign, now = Date.now()) {
  return {
    slug: campaign.slug,
    cityName: campaign.cityName,
    title: campaign.content?.h1 || "¿Quién representa mejor a tu comunidad?",
    opensAt: campaign.content?.opensAt || null,
    closesAt: campaign.content?.closesAt || null,
    phase: campaignPhase(campaign.content, now)
  };
}
