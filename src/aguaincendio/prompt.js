export const PROMPT_VERSION = "versus-no-names-final-cta-v3-2026-12-02";

export function videoPrompt(campaign) {
  const candidateCount = campaign.candidates.length;
  const compositions = {
    2: "Position the first adult on the left and the second adult on the right, separated by a large metallic VS symbol, with equal size, lighting, camera attention, and visual prominence.",
    3: "Arrange the three adults in one straight horizontal row: first adult on the left, second adult in the center, and third adult on the right. All three must stand on exactly the same depth plane, baseline, and camera distance, with identical head height, body scale, crop, lighting, sharpness, and visual prominence. Leave a clearly visible gap between every silhouette. No person may overlap, cover, occlude, touch, stand in front of, stand behind, appear closer than, or appear larger than either of the other two. Do not use a triangular, staggered, layered, stacked, or foreground/background arrangement. The center adult must not be pushed forward or enlarged. Keep the camera perpendicular to the row and never zoom toward or favor one person. Place one single large metallic VS symbol behind the three-person composition. Show the letters VS exactly once; do not duplicate or repeat the symbol, and do not place separate VS graphics between people.",
    4: "Arrange the four adults in a balanced two-by-two composition designed for the vertical frame: two in the upper half and two in the lower half. Place one single large metallic VS symbol at the center behind the four-person composition. Show the letters VS exactly once; do not duplicate or repeat the symbol, and do not place separate VS graphics between people. Give all four people exactly equal size, lighting, screen time, camera attention, and visual prominence."
  };
  const composition = compositions[candidateCount];
  if (!composition) throw new Error("El video requiere entre dos y cuatro personas.");
  const logoReference = candidateCount + 1;

  return `Follow this fixed AguaIncendio visual master template consistently. Create a 10-second cinematic sports-style versus introduction featuring the ${candidateCount} adults shown in the first ${candidateCount} reference images. Preserve the same pacing, dramatic arena look, transition language, sound design, logo treatment, typography, color palette, and final call-to-action structure for every video made from this template.

Do not display, infer, mention, pronounce, or add any person's name. Keep each person's original facial features, identity, skin tone, hairstyle, clothing cues, and overall appearance unchanged. Do not merge, swap, beautify, age, or caricature any face. ${composition}

Add a dramatic dark arena background, subtle smoke, metallic particles, cinematic spotlights, smooth camera movement, professional sports-broadcast transitions, and cinematic sound design. Every person remains stationary, with no physical confrontation, aggressive gestures, weapons, symbols, endorsements, or depiction of results.

Use reference image ${logoReference} only as the AguaIncendio brand logo; do not treat it as a person, and preserve its exact proportions and lettering. Show the AguaIncendio logo prominently at the beginning of the video.

FINAL SHOT REQUIREMENT: only after the entire versus presentation and all other transitions are complete, use the final two seconds for a clean dark end card with the logo and a large, polished call-to-action button that reads exactly “¡VOTA AQUÍ!”. This must be the absolute last shot and the last visible message in the video. Do not show any scene, person, transition, title, logo-only frame, fade to another card, or additional text after “¡VOTA AQUÍ!”. Hold this final call-to-action card until the video ends.

Vertical 9:16, 1080p, realistic photography, high production quality, neutral presentation, no spoken dialogue, and no captions other than VS and the final “¡VOTA AQUÍ!”.`;
}
