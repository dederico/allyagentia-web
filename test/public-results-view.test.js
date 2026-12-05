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

test("monterrey-prian conserva barras y porcentajes al ocultar conteos públicos", () => {
  const before = renderPublicResults(results);
  const after = renderPublicResults(results, { hideVoteCounts: true });

  assert.deepEqual(after.percentages, before.percentages);
  assert.match(before.rowsHtml, /width:33\.3%/);
  assert.match(after.rowsHtml, /width:33\.3%/);
  assert.match(before.rowsHtml, /width:66\.7%/);
  assert.match(after.rowsHtml, /width:66\.7%/);
  assert.match(after.rowsHtml, />33\.3%<\/span>/);
  assert.match(after.rowsHtml, />66\.7%<\/span>/);
  assert.match(before.rowsHtml, /class="vote-count">4<\/span>/);
  assert.match(before.rowsHtml, /class="vote-count">8<\/span>/);
  assert.doesNotMatch(after.rowsHtml, /class="vote-count"/);
  assert.equal(before.totalText, "12 votos");
  assert.equal(after.totalText, "");
  assert.equal(after.hideTotal, true);
});

test("sólo monterrey-prian activa la presentación sin conteos", () => {
  const campaign = {
    slug: "monterrey-prian",
    cityName: "Monterrey PRIAN",
    assetFingerprint: "test",
    content: {},
    candidates: [
      { key: "a", name: "Primera opción", imagePath: "/a.jpg" },
      { key: "b", name: "Segunda opción", imagePath: "/b.jpg" }
    ]
  };
  const hiddenPage = campaignPage(campaign);
  const ordinaryPage = campaignPage({ ...campaign, slug: "monterrey" });

  assert.match(hiddenPage, /data-hide-vote-counts="true"/);
  assert.match(hiddenPage, /<strong id="result-total" hidden><\/strong>/);
  assert.match(hiddenPage, /<script type="module" src="\/aguaincendio\/survey\.js\?v=20261205-2" defer><\/script>/);
  assert.match(ordinaryPage, /data-hide-vote-counts="false"/);
  assert.match(ordinaryPage, /<strong id="result-total">Cargando…<\/strong>/);
});
