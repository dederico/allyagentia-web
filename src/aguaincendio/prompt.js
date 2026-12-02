export const PROMPT_VERSION = "versus-v2-2026-11-30";
export function videoPrompt(campaign) {
  const candidates = campaign.candidates;
  const names = candidates.map((candidate, index) => `reference image ${index + 1}: ${candidate.name}`).join("; ");
  const composition = candidates.length === 3
    ? "Arrange the three people in a balanced left, center, and right composition. Separate them with subtle metallic VS graphics while giving every person exactly equal size, lighting, camera attention, and visual prominence."
    : "Position the first person on the left and the second person on the right, separated by a large metallic VS symbol, with equal size, lighting, camera attention, and visual prominence.";
  const logoReference = candidates.length + 1;
  return `Create a 10-second cinematic sports-style versus introduction for a neutral public opinion survey in ${campaign.cityName}, featuring the ${candidates.length} adults in the first ${candidates.length} reference images (${names}).

Keep each person's original facial features, identity, skin tone, hairstyle, clothing cues, and overall appearance unchanged. Do not merge, swap, beautify, age, or caricature any face. ${composition}

Add a dramatic dark arena background, subtle smoke, metallic particles, and cinematic spotlights. Use smooth camera movement and professional sports-broadcast transitions. Every person remains stationary, with no physical confrontation, aggressive gestures, weapons, party symbols, endorsements, or depiction of poll results.

Use reference image ${logoReference} only as the AguaIncendio brand logo; do not treat it as a person, and preserve its exact proportions and lettering. Finish on a clean dark background with space for an informational title and website. Vertical 9:16, 1080p, realistic photography, high production quality, neutral presentation, no spoken dialogue, no captions other than VS.`;
}
