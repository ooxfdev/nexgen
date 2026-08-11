import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const appUrl = required("R1_MVP_APP_URL").replace(/\/$/, "");
const sessionSecret = required("NEXGEN_SESSION_SECRET");

const ids = {
  member: "11111111-1111-4111-8111-111111111111",
  admin: "22222222-2222-4222-8222-222222222222",
  moderator: "66666666-6666-4666-8666-666666666666",
  resource: "33333333-3333-4333-8333-333333333333",
  category: "44444444-4444-4444-8444-444444444444",
  tag: "55555555-5555-4555-8555-555555555555"
};

const sessions = {
  member: sessionCookie(ids.member, "r1_mvp_member"),
  admin: sessionCookie(ids.admin, "r1_mvp_admin"),
  moderator: sessionCookie(ids.moderator, "r1_mvp_moderator")
};

const seededTitle = "Nexgen MVP Private PDF";
const submittedTitle = "MVP Submitted Resource";
const managedTitle = "MVP Submitted Resource — Managed";
const runtimeCategoryName = "Runtime Category";

await run();

async function run() {
  const anonymous = await request("/library", { redirect: "manual" });
  assert.ok([302, 303, 307, 308].includes(anonymous.status), `anonymous Library must redirect, got ${anonymous.status}`);
  assert.match(anonymous.headers.get("location") ?? "", /\/auth\/telegram/);

  await pageContains("/library", sessions.member, seededTitle, "member Library");
  await pageContains(`/library?q=${encodeURIComponent("Nexgen MVP Private")}`, sessions.member, seededTitle, "Library search");
  await pageContains(`/search?q=${encodeURIComponent("Nexgen MVP Private")}`, sessions.member, seededTitle, "Universal Search");
  await pageContains(`/library/${ids.resource}`, sessions.member, seededTitle, "Resource detail");
  await pageContains(`/library/${ids.resource}/read`, sessions.member, seededTitle, "private PDF Reader shell");

  const favorite = await mutation(`/api/knowledge/resources/${ids.resource}/favorite`, sessions.member, "POST");
  assert.equal(favorite.status, 200, `favorite failed: ${await responseDebug(favorite)}`);
  assert.equal((await favorite.json()).favorited, true);
  await pageContains("/library?view=favorites", sessions.member, seededTitle, "Favorites Library view");

  const readLater = await mutation(`/api/knowledge/resources/${ids.resource}/read-later`, sessions.member, "POST");
  assert.equal(readLater.status, 200, `Read Later save failed: ${await responseDebug(readLater)}`);

  const progress = await mutation(
    `/api/knowledge/resources/${ids.resource}/reading-progress`,
    sessions.member,
    "PUT",
    { currentPage: 2 }
  );
  assert.equal(progress.status, 200, `reading progress failed: ${await responseDebug(progress)}`);
  const progressBody = await progress.json();
  assert.equal(progressBody.currentPage, 2);
  assert.equal(progressBody.totalPages, 3);
  assert.ok(progressBody.progressPercent > 0 && progressBody.progressPercent < 100);
  await pageContains("/library?view=saved&readStatus=reading", sessions.member, seededTitle, "Continue Reading state");

  const collectionCreate = await mutation("/api/knowledge/collections", sessions.member, "POST", {
    title: "MVP Core Loop Collection",
    description: "Created by the isolated R1 runtime proof.",
    visibility: "private"
  });
  assert.equal(collectionCreate.status, 201, `collection create failed: ${await responseDebug(collectionCreate)}`);
  const collectionBody = await collectionCreate.json();
  const collectionId = collectionBody.collection?.id;
  assert.match(String(collectionId), /^[0-9a-f-]{36}$/i);

  const collectionAdd = await mutation(
    `/api/knowledge/collections/${collectionId}/resources/${ids.resource}`,
    sessions.member,
    "POST"
  );
  assert.equal(collectionAdd.status, 200, `collection Resource add failed: ${await responseDebug(collectionAdd)}`);
  await pageContains(`/library/collections/${collectionId}`, sessions.member, seededTitle, "Collection detail");

  const submission = await mutation("/api/knowledge/submissions", sessions.member, "POST", {
    type: "article",
    title: submittedTitle,
    description: "Submitted through the real R1 runtime route.",
    sourceUrl: "https://example.com/r1-mvp-submitted",
    originalCreator: "MVP Runtime Creator",
    coverUrl: "",
    categoryId: ids.category,
    language: "en",
    tagIds: [ids.tag]
  });
  assert.equal(submission.status, 201, `Resource submission failed: ${await responseDebug(submission)}`);
  const submissionBody = await submission.json();
  const submissionId = submissionBody.submission?.id;
  assert.match(String(submissionId), /^[0-9a-f-]{36}$/i);

  const memberReview = await mutation(`/api/knowledge/reviews/${submissionId}`, sessions.member, "POST", {
    decision: "approve",
    note: "",
    rightsStatus: "open_license",
    sourceUrl: "https://example.com/r1-mvp-submitted",
    originalCreator: "MVP Runtime Creator",
    rightsVerified: true
  });
  assert.equal(memberReview.status, 403, "member unexpectedly received knowledge.review authority");

  await pageContains("/library/review", sessions.admin, submittedTitle, "Admin review queue");
  const adminReview = await mutation(`/api/knowledge/reviews/${submissionId}`, sessions.admin, "POST", {
    decision: "approve",
    note: "Approved by isolated R1 MVP proof.",
    rightsStatus: "open_license",
    sourceUrl: "https://example.com/r1-mvp-submitted",
    originalCreator: "MVP Runtime Creator",
    rightsVerified: true
  });
  assert.equal(adminReview.status, 200, `Admin review failed: ${await responseDebug(adminReview)}`);
  assert.equal((await adminReview.json()).submission?.status, "published");

  await pageContains("/library/manage", sessions.admin, submittedTitle, "Admin catalog management");

  const moderatorCatalogWrite = await mutation(
    `/api/knowledge/manage/resources/${submissionId}`,
    sessions.moderator,
    "PATCH",
    managedResourcePayload(submittedTitle)
  );
  assert.equal(moderatorCatalogWrite.status, 403, "moderator with knowledge.review unexpectedly received admin.system catalog authority");

  const memberCatalogWrite = await mutation(
    `/api/knowledge/manage/resources/${submissionId}`,
    sessions.member,
    "PATCH",
    managedResourcePayload(submittedTitle)
  );
  assert.equal(memberCatalogWrite.status, 403, "member unexpectedly received admin.system catalog authority");

  const resourceUpdate = await mutation(
    `/api/knowledge/manage/resources/${submissionId}`,
    sessions.admin,
    "PATCH",
    managedResourcePayload(managedTitle)
  );
  assert.equal(resourceUpdate.status, 200, `published Resource management failed: ${await responseDebug(resourceUpdate)}`);
  await pageContains(`/library/${submissionId}`, sessions.member, managedTitle, "managed published Resource detail");

  const categoryCreate = await mutation("/api/knowledge/manage/categories", sessions.admin, "POST", {
    slug: "runtime-category",
    name: runtimeCategoryName,
    description: "Created by the R1 MVP runtime proof."
  });
  assert.equal(categoryCreate.status, 201, `category create failed: ${await responseDebug(categoryCreate)}`);
  const categoryId = (await categoryCreate.json()).category?.id;
  assert.match(String(categoryId), /^[0-9a-f-]{36}$/i);

  await pageContains("/library/submit", sessions.member, runtimeCategoryName, "active category in submission taxonomy");

  const categoryUpdate = await mutation(`/api/knowledge/manage/categories/${categoryId}`, sessions.admin, "PATCH", {
    slug: "runtime-category-updated",
    name: "Runtime Category Updated",
    description: "Updated by the R1 MVP runtime proof."
  });
  assert.equal(categoryUpdate.status, 200, `category update failed: ${await responseDebug(categoryUpdate)}`);

  const categoryArchive = await mutation(`/api/knowledge/manage/categories/${categoryId}`, sessions.admin, "PATCH", {
    archived: true
  });
  assert.equal(categoryArchive.status, 200, `category archive failed: ${await responseDebug(categoryArchive)}`);
  await pageExcludes("/library/submit", sessions.member, "Runtime Category Updated", "archived category submission taxonomy");

  const categoryRestore = await mutation(`/api/knowledge/manage/categories/${categoryId}`, sessions.admin, "PATCH", {
    archived: false
  });
  assert.equal(categoryRestore.status, 200, `category restore failed: ${await responseDebug(categoryRestore)}`);
  await pageContains("/library/submit", sessions.member, "Runtime Category Updated", "restored category submission taxonomy");

  console.log("R1 MVP runtime proof: PASS");
  console.log("Covered: auth gate, search, open, Reader shell, save, Continue Reading, Collection, submission, Admin review, Resource metadata, category administration, permission negatives.");
  console.log("Private PDF signed-URL issuance is intentionally excluded because that route forces a live Telegram entitlement recheck; R1.3/R0.5 proof remains authoritative for that boundary.");
}

function managedResourcePayload(title) {
  return {
    type: "article",
    title,
    description: "Managed after publication by the real admin catalog route.",
    sourceUrl: "https://example.com/r1-mvp-submitted-managed",
    originalCreator: "MVP Runtime Creator",
    coverUrl: "",
    categoryId: ids.category,
    language: "en",
    rightsStatus: "open_license",
    visibility: "members",
    tagIds: [ids.tag],
    rightsVerified: true
  };
}

async function pageContains(path, cookie, needle, label) {
  const response = await request(path, { cookie });
  assert.equal(response.status, 200, `${label} failed with HTTP ${response.status}`);
  const html = await response.text();
  assert.ok(html.includes(needle), `${label} did not render expected content: ${needle}`);
}

async function pageExcludes(path, cookie, needle, label) {
  const response = await request(path, { cookie });
  assert.equal(response.status, 200, `${label} failed with HTTP ${response.status}`);
  const html = await response.text();
  assert.ok(!html.includes(needle), `${label} unexpectedly rendered excluded content: ${needle}`);
}

async function mutation(path, cookie, method, body) {
  return request(path, {
    cookie,
    method,
    body,
    headers: { origin: appUrl }
  });
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers ?? {});
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) headers.set("content-type", "application/json");
  return fetch(`${appUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    redirect: options.redirect ?? "follow"
  });
}

function sessionCookie(userId, telegramUserId) {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      telegramUserId,
      exp: Math.floor(Date.now() / 1000) + 3600
    })
  ).toString("base64url");
  const signature = createHmac("sha256", sessionSecret).update(payload).digest("base64url");
  return `nexgen_session=${payload}.${signature}`;
}

async function responseDebug(response) {
  try {
    return `${response.status} ${await response.clone().text()}`;
  } catch {
    return String(response.status);
  }
}

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
