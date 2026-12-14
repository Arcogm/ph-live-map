import { startLabel } from "../layers/volcano-data.js";

const PHIVOLCS_URL = "https://wovodat.phivolcs.dost.gov.ph/bulletin/list-of-bulletin";

function paragraph(className, ...children) {
  const p = document.createElement("p");
  p.className = className;
  p.append(...children);
  return p;
}

function externalLink(href, text, className = "") {
  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = className;
  link.textContent = text;
  return link;
}

/**
 * The detail view for one volcano: `{ title, body }`. It never states a level
 * of danger, because no source this page can read keeps one up to date.
 */
export function volcanoDetail(volcano) {
  const body = document.createElement("div");
  const since = startLabel(volcano.since);
  body.append(
    paragraph("detail-lead", "Active volcano"),
    paragraph(
      "detail-note volcano-note",
      since ? `NASA lists ongoing eruptive activity here, starting ${since}.` : "NASA lists ongoing eruptive activity here.",
    ),
    paragraph(
      "detail-note",
      "This is not an alert level. PHIVOLCS sets alert levels and danger zones, and can change them at any time.",
    ),
    externalLink(PHIVOLCS_URL, "Check the alert level at PHIVOLCS", "button volcano-official"),
  );
  if (volcano.reportUrl) {
    body.append(paragraph("detail-foot", externalLink(volcano.reportUrl, "Eruption history at the Smithsonian")));
  }
  return { title: volcano.name, body };
}
