import assert from "node:assert/strict";
import { test } from "node:test";
import { renderPublicResults } from "../public/aguaincendio/survey.js";
import { campaignPage } from "../src/aguaincendio/templates.js";

const results = {
  totalVotes: 12,
  candidates: [
    { key: "a", name: "Primera opción", count: 4, percentage: 33.3 },
    { key: "b", name: "Segunda opción", count: 8, percentage: 66.7 }
  ]
};

const baseCampaign = {
  cityName: "Careo de prueba",
  assetFingerprint: "test",
  content: {},
  candidates: [
    { key: "a", name: "Primera opción", imagePath: "/a.jpg" },
    { key: "b", name: "Segunda opción", imagePath: "/b.jpg" }
  ]
};

test("la vista pública conserva barras y porcentajes sin mostrar cantidades absolutas", () => {
  const view = renderPublicResults(results);

  assert.deepEqual(view.percentages, results.candidates.map(({ percentage }) => percentage));
  assert.match(view.rowsHtml, /width:33\.3%/);
  assert.match(view.rowsHtml, /width:66\.7%/);
  assert.match(view.rowsHtml, />33\.3%<\/span>/);
  assert.match(view.rowsHtml, />66\.7%<\/span>/);
  assert.doesNotMatch(view.rowsHtml, /vote-count/);
  assert.doesNotMatch(view.rowsHtml, />4(?:<|\s|·)/);
  assert.doesNotMatch(view.rowsHtml, />8(?:<|\s|·)/);
  assert.doesNotMatch(view.rowsHtml, /12 votos?/);
});

test("Monterrey PRIAN, Gubernatura y careos futuros usan la misma vista sin conteos", () => {
  const campaigns = [
    { slug: "monterrey-prian", content: {}, expectedPhase: "open" },
    { slug: "gubernatura", content: { closesAt: "2099-12-31T23:59:00-06:00" }, expectedPhase: "open" },
    { slug: "nuevo-careo", content: { closesAt: "2000-01-01T00:00:00Z" }, expectedPhase: "closed" }
  ];

  for (const campaign of campaigns) {
    const page = campaignPage({ ...baseCampaign, ...campaign });
    assert.doesNotMatch(page, /data-hide-vote-counts/);
    assert.doesNotMatch(page, /id="result-total"/);
    assert.doesNotMatch(page, /Cargando…/);
    assert.match(page, /id="public-results"/);
    assert.match(page, new RegExp(`data-phase="${campaign.expectedPhase}"`));
    assert.match(page, /<script type="module" src="\/aguaincendio\/survey\.js\?v=20261205-3" defer><\/script>/);
  }
});
