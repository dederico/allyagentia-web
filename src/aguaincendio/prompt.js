export const PROMPT_VERSION = "versus-no-names-v1-2026-12-02";

export function videoPrompt(campaign) {
  const candidateCount = campaign.candidates.length;
  const composition = candidateCount === 3
    ? "Arrange the three adults in a balanced left, center, and right composition. Place one single large metallic VS symbol behind the three-person composition. Show the letters VS exactly once; do not duplicate or repeat the symbol, and do not place separate VS graphics between people. Give every person exactly equal size, lighting, camera attention, and visual prominence."
    : "Position the first adult on the left and the second adult on the right, separated by a large metallic VS symbol, with equal size, lighting, camera attention, and visual prominence.";
  const logoReference = candidateCount + 1;

  return `Create a 10-second cinematic sports-style versus introduction featuring the ${candidateCount} adults shown in the first ${candidateCount} reference images.

Do not display, infer, mention, pronounce, or add any person's name. Keep each person's original facial features, identity, skin tone, hairstyle, clothing cues, and overall appearance unchanged. Do not merge, swap, beautify, age, or caricature any face. ${composition}

Add a dramatic dark arena background, subtle smoke, metallic particles, cinematic spotlights, smooth camera movement, professional sports-broadcast transitions, and cinematic sound design. Every person remains stationary, with no physical confrontation, aggressive gestures, weapons, symbols, endorsements, or depiction of results.

Use reference image ${logoReference} only as the AguaIncendio brand logo; do not treat it as a person, and preserve its exact proportions and lettering. Finish on a clean dark background with space for an informational title and website. Vertical 9:16, 1080p, realistic photography, high production quality, neutral presentation, no spoken dialogue, no captions other than VS.`;
}
