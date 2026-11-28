import assert from "node:assert/strict";
import test from "node:test";
import { routeFor, pageHref } from "../src/lib/routes.ts";

test("root and GitHub Pages routes preserve the editor and recover from an unknown location", () => {
  assert.equal(routeFor("/", "", "/"), "create");
  assert.equal(routeFor("/", "#terms", "/"), "terms");
  assert.equal(pageHref("terms", "/skills_toolkit/missing", "/skills_toolkit/"), "/skills_toolkit/#terms");
  assert.equal(routeFor("/skills_toolkit/", "#guide", "/skills_toolkit/"), "guide");
  assert.equal(routeFor("/skills_toolkit/", "#tour", "/skills_toolkit/"), "tour");
  assert.equal(routeFor("/skills_toolkit/index.html", "#guide", "/skills_toolkit/"), "guide");
  assert.equal(routeFor("/skills_toolkit", "#library", "/skills_toolkit/"), "library");
  assert.equal(routeFor("/", "#missing", "/"), "not-found");
  assert.equal(routeFor("/skills_toolkit/missing", "#guide", "/skills_toolkit/"), "not-found");
  assert.equal(pageHref("create", "/lost/robot", "/"), "/#create");
  assert.equal(pageHref("guide", "/skills_toolkit/", "/skills_toolkit/"), "#guide");
  assert.equal(pageHref("library", "/skills_toolkit/lost/robot", "/skills_toolkit/"), "/skills_toolkit/#library");
});
