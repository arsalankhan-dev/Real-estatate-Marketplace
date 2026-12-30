const base = "http://localhost:3005";
const routes = [
  "/",
  "/properties",
  "/properties?city=Islamabad&purpose=For+Sale",
  "/properties?purpose=For+Rent",
  "/properties?propertyType=Commercial&sort=price_desc",
  "/properties?minPrice=20000000&maxPrice=100000000&bedrooms=4",
  "/properties/demo-pk-res-001",
  "/properties/demo-pk-comm-001",
  "/properties/demo-pk-plot-001",
  "/properties/demo-pk-rent-001",
  "/agents",
  "/agents/tariq-mahmood",
  "/agencies",
  "/agencies/pakistan-property-center-islamabad",
  "/projects",
  "/projects/margalla-view-residences",
  "/articles",
  "/articles/buying-property-in-islamabad",
  "/cities",
  "/locations/islamabad",
  "/locations/blue-area",
  "/locations/dha",
];

async function run() {
  let failures = 0;
  for (const r of routes) {
    const res = await fetch(base + r, { signal: AbortSignal.timeout(30000) });
    const text = await res.text();
    const ok =
      res.status === 200 &&
      !text.includes("Application error") &&
      !text.includes("__next_error__");
    console.log(res.status, ok ? "PASS" : "FAIL", r, `len=${text.length}`);
    if (!ok) failures++;
  }

  const adminRes = await fetch(base + "/admin", {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  const adminLoc = adminRes.headers.get("location") ?? "";
  const adminOk =
    (adminRes.status === 307 || adminRes.status === 303 || adminRes.status === 302) &&
    adminLoc.includes("/admin/login");
  console.log("Admin unauth:", adminRes.status, adminLoc, adminOk ? "PASS" : "FAIL");
  if (!adminOk) failures++;

  const propHtml = await (await fetch(base + "/properties/demo-pk-res-001")).text();
  const match = propHtml.match(/\/api\/public\/media\/([0-9a-f-]+)/);
  if (match) {
    const mediaRes = await fetch(base + match[0]);
    const buf = await mediaRes.arrayBuffer();
    const mediaOk =
      mediaRes.status === 200 &&
      (mediaRes.headers.get("content-type") ?? "").startsWith("image/") &&
      buf.byteLength > 1000;
    console.log(
      "Media API:",
      mediaRes.status,
      mediaRes.headers.get("content-type"),
      `bytes=${buf.byteLength}`,
      mediaOk ? "PASS" : "FAIL",
    );
    if (!mediaOk) failures++;
  } else {
    console.log("Media API: FAIL (no /api/public/media/ found)");
    failures++;
  }

  if (failures > 0) {
    console.error(`Total failures: ${failures}`);
    process.exit(1);
  }
  console.log("ALL ROUTE & MEDIA CHECKS PASSED");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
