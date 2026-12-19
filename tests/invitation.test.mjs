import { test } from "node:test";
import assert from "node:assert/strict";
import { publicPage, publicPaths, site } from "../src/lib/publicPage.ts";

test("the invitation has a public canonical link and a large share image", () => {
  const page = publicPage("/invite", "دعوت", "رأی بده");
  assert.equal(page.alternates.canonical, site + "/invite");
  assert.equal(page.openGraph.url, page.alternates.canonical);
  assert.equal(page.twitter.card, "summary_large_image");
  assert.equal(page.openGraph.images[0].url, site + "/share.png");
  assert.ok(publicPaths.includes("/invite"));
});

test("stories never inherit a public canonical URL or indexing", () => {
  const page = publicPage(null, "داستان", "رأی بده");
  assert.equal(page.robots.index, false);
  assert.equal(page.alternates, undefined);
  assert.equal(page.openGraph.url, undefined);
  assert.ok(publicPaths.every(path => !/^\/(cat|stories|api)/.test(path)));
});
