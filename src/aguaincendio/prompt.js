export const PROMPT_VERSION = "versus-v2-2026-11-30";
export function videoPrompt(campaign) {
  const [left, right] = campaign.candidates;
  return `Create a 10-second cinematic sports-style versus introduction for a neutral public opinion survey in ${campaign.cityName}, featuring the two adults in the first two reference images: ${left.name} on the left and ${right.name} on the right.

Keep their original facial features, identity, skin tone, hairstyle, clothing cues, and overall appearance unchanged. Do not merge, swap, beautify, age, or caricature either face. Position them on opposite sides with equal lighting, size, camera attention, and visual prominence.

Add a dramatic dark arena background, subtle smoke, metallic particles, cinematic spotlights, and a large metallic “VS” symbol in the center. Use smooth camera movement and professional sports-broadcast transitions. Both people remain stationary, with no physical confrontation, aggressive gestures, weapons, party symbols, endorsements, or depiction of poll results.

Use the third reference image only as the AguaIncendio brand logo; preserve its exact proportions and lettering. Finish on a clean dark background with space for an informational title and website. Vertical 9:16, 1080p, realistic photography, high production quality, neutral presentation, no spoken dialogue, no captions other than VS.`;
}
