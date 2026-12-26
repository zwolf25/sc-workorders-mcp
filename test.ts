import assert from "node:assert";
import {
  apiFetch,
  buildFilter,
  buildLocationFilter,
  buildOrderBy,
  buildTradeFilter,
  toCompactWorkOrder,
  toCompactLocation,
  toCompactNote,
  toCompactTrade,
  toCompactAsset,
  toCompactActivity,
  getWorkOrderContext,
  WORKORDER_SELECT,
  WORKORDER_EXPAND,
  LOCATION_SELECT,
  NOTE_SELECT,
  TRADE_SELECT,
  ASSET_SELECT,
  ASSET_CAP,
  ACTIVITY_SELECT,
  countWorkOrdersBy,
  buildInvoiceFilter,
  buildProposalFilter,
  INVOICE_SELECT,
  INVOICE_DETAIL_EXPAND,
  PROPOSAL_SELECT,
  PROPOSAL_EXPAND,
  toCompactInvoiceRow,
  toCompactInvoiceDetail,
  toCompactProposal,
} from "./src/sc-client.js";

// Fixture convention: most values below (work order/provider/location names,
// the notes work order ID) are hardcoded real records in the SB2 sandbox, not
// read from env. That's deliberate, not an oversight — this script is a live
// integration test with no mocking, and these are stable enough sandbox
// fixtures that env-var plumbing for each one would be pure ceremony. The one
// exception, SC_TEST_WORKORDER_ID, exists because get_work_order's fixture
// only needs *some* real ID, not a specific one with specific data (unlike
// the notes/category/provider checks, which depend on specific field values
// only certain records have).

async function main() {
  const t0 = Date.now();
  const token1 = await apiFetch("/v3/odata/workorders", { $top: "1" });
  const tokenLatency = Date.now() - t0;
  assert.ok(Array.isArray(token1.value), "expected a work order list");
  console.log(`PASS: token + first fetch round-trip (${tokenLatency}ms)`);

  const t1 = Date.now();
  const filter = buildFilter({ maxResults: 5 } as any);
  const searchResult = await apiFetch("/v3/odata/workorders", {
    ...(filter ? { $filter: filter } : {}),
    $select: WORKORDER_SELECT,
    $expand: WORKORDER_EXPAND,
    $top: "5",
  });
  const searchLatency = Date.now() - t1;
  const workOrders = (searchResult.value ?? []).map(toCompactWorkOrder);
  assert.ok(workOrders.length <= 5, "search_work_orders should respect maxResults");
  assert.ok(
    workOrders.every(
      (wo: { id: number; status: { primary: string } }) => typeof wo.id === "number" && wo.status.primary,
    ),
    "each result needs id + status",
  );
  assert.ok(
    workOrders.every((wo: { locationName: string }) => typeof wo.locationName === "string" && wo.locationName),
    "each result needs a non-empty locationName alongside locationId",
  );
  console.log(`PASS: search_work_orders returned ${workOrders.length} results (${searchLatency}ms)`);

  const testId = process.env.SC_TEST_WORKORDER_ID ? Number(process.env.SC_TEST_WORKORDER_ID) : workOrders[0]?.id;
  assert.ok(testId, "need a work order id to test get_work_order (set SC_TEST_WORKORDER_ID or have search results)");

  const t2 = Date.now();
  const raw = await apiFetch(`/v3/odata/workorders(${testId})`, {
    $select: WORKORDER_SELECT,
    $expand: WORKORDER_EXPAND,
  });
  const getLatency = Date.now() - t2;
  const wo = toCompactWorkOrder(raw);
  assert.strictEqual(wo.id, testId, "get_work_order should return the requested id");
  assert.ok(
    wo.provider === null || (typeof wo.provider.id === "number" && wo.provider.name),
    "provider should be null or a {id, name, ...} object",
  );
  console.log(`PASS: get_work_order(${testId}) matched, provider=${wo.provider?.name ?? "none"} (${getLatency}ms)`);

  const t4 = Date.now();
  const providerFilter = buildFilter({ providerName: "Fahey" } as any);
  const providerResult = await apiFetch("/v3/odata/workorders", {
    $filter: providerFilter!,
    $select: WORKORDER_SELECT,
    $expand: WORKORDER_EXPAND,
    $top: "3",
  });
  const providerLatency = Date.now() - t4;
  const providerMatches = (providerResult.value ?? []).map(toCompactWorkOrder);
  assert.ok(providerMatches.length > 0, "providerName filter should find at least one work order");
  assert.ok(
    providerMatches.every((wo: { provider: { name: string } | null }) =>
      wo.provider?.name.toLowerCase().includes("fahey"),
    ),
    "every result should have a provider name containing the filter term (case-insensitive)",
  );
  console.log(
    `PASS: search_work_orders providerName='Fahey' returned ${providerMatches.length} results (${providerLatency}ms)`,
  );

  const t3 = Date.now();
  const locFilter = buildLocationFilter({ name: "Union" });
  const locResult = await apiFetch("/v3/odata/locations", {
    $filter: locFilter!,
    $select: LOCATION_SELECT,
    $top: "10",
  });
  const locLatency = Date.now() - t3;
  const locations = (locResult.value ?? []).map(toCompactLocation);
  assert.ok(locations.length > 0, "search_locations fuzzy name match should find at least one result");
  assert.ok(
    locations.every((loc: { id: number; name: string }) => typeof loc.id === "number" && loc.name),
    "each location needs id + name",
  );
  console.log(`PASS: search_locations name='Union' returned ${locations.length} results (${locLatency}ms)`);

  const t5 = Date.now();
  const categoryFilter = buildFilter({ category: "REPAIR", completedDateFrom: "2020-01-01" } as any);
  const categoryResult = await apiFetch("/v3/odata/workorders", {
    $filter: categoryFilter!,
    $select: WORKORDER_SELECT,
    $expand: WORKORDER_EXPAND,
    $top: "5",
  });
  const categoryLatency = Date.now() - t5;
  const categoryMatches = (categoryResult.value ?? []).map(toCompactWorkOrder);
  assert.ok(categoryMatches.length > 0, "category+completedDateFrom filter should find at least one work order");
  assert.ok(
    categoryMatches.every(
      (wo: { category: string; completedDate: string | null }) => wo.category === "REPAIR" && wo.completedDate,
    ),
    "every result should be REPAIR category with a non-null completedDate",
  );
  console.log(
    `PASS: search_work_orders category+completedDateFrom returned ${categoryMatches.length} results (${categoryLatency}ms)`,
  );

  const t6 = Date.now();
  const orderBy = buildOrderBy("createdDate", "desc");
  const sortResult = await apiFetch("/v3/odata/workorders", {
    $orderby: orderBy!,
    $select: WORKORDER_SELECT,
    $expand: WORKORDER_EXPAND,
    $top: "10",
  });
  const sortLatency = Date.now() - t6;
  const sorted = (sortResult.value ?? []).map(toCompactWorkOrder);
  const isNonIncreasing = sorted.every(
    (wo: { createdDate: string }, i: number) => i === 0 || wo.createdDate <= sorted[i - 1].createdDate,
  );
  assert.ok(isNonIncreasing, "sortBy=createdDate desc should return non-increasing createdDate values");
  console.log(
    `PASS: search_work_orders sortBy=createdDate desc returned ${sorted.length} results in order (${sortLatency}ms)`,
  );

  const t7 = Date.now();
  const [page1, page2] = await Promise.all([
    apiFetch("/v3/odata/workorders", { $top: "5", $skip: "0", $count: "true", $select: WORKORDER_SELECT }),
    apiFetch("/v3/odata/workorders", { $top: "5", $skip: "5", $count: "true", $select: WORKORDER_SELECT }),
  ]);
  const pageLatency = Date.now() - t7;
  const page1Ids = new Set((page1.value ?? []).map((wo: any) => wo.Id));
  const page2Ids = (page2.value ?? []).map((wo: any) => wo.Id);
  assert.ok(
    page2Ids.every((id: number) => !page1Ids.has(id)),
    "offset=5 page should not overlap offset=0 page",
  );
  const totalCount = page1["@odata.count"];
  assert.ok(typeof totalCount === "number" && totalCount > 10, "@odata.count should report the full match count");
  console.log(`PASS: pagination offset=0/5 non-overlapping, totalCount=${totalCount} (${pageLatency}ms)`);

  const t8 = Date.now();
  // The sandbox re-syncs weekly, so this fixture can vanish; skip on 404 only, so real failures still fail.
  let notesData: { value?: unknown[] } | null = null;
  try {
    notesData = await apiFetch(`/v3/odata/workorders(374188704)/notes`, { $select: NOTE_SELECT });
  } catch (err) {
    if (!(err instanceof Error && err.message.startsWith("Not found"))) throw err;
    console.log("SKIP: get_work_order_notes(374188704) fixture gone from sandbox; replace the ID in test.ts");
  }
  if (notesData) {
    const notesLatency = Date.now() - t8;
    const notes = (notesData.value ?? []).map(toCompactNote);
    assert.ok(notes.length > 1, "known multi-note work order should return more than one note");
    assert.ok(
      notes.every((n: { text: string; createdBy: string }) => n.text && n.createdBy),
      "every note should have non-empty text and createdBy",
    );
    console.log(`PASS: get_work_order_notes(374188704) returned ${notes.length} notes (${notesLatency}ms)`);
  }

  const t9 = Date.now();
  const invoiceRaw = await apiFetch(`/v3/odata/workorders(357049342)`, {
    $select: WORKORDER_SELECT,
    $expand: WORKORDER_EXPAND,
  });
  const invoiceLatency = Date.now() - t9;
  const invoiceWo = toCompactWorkOrder(invoiceRaw);
  assert.ok(invoiceWo.invoice !== null, "known invoiced work order should return a non-null invoice");
  assert.ok(
    typeof invoiceWo.invoice!.id === "number" && invoiceWo.invoice!.status,
    "invoice should be a well-formed {id, status, ...} object",
  );
  console.log(
    `PASS: get_work_order(357049342) invoice=${invoiceWo.invoice!.status} total=${invoiceWo.invoice!.total} (${invoiceLatency}ms)`,
  );

  const t10 = Date.now();
  const tradeFilter = buildTradeFilter({ name: "maint" });
  const tradeResult = await apiFetch("/v3/odata/trades", { $filter: tradeFilter!, $select: TRADE_SELECT, $top: "10" });
  const tradeLatency = Date.now() - t10;
  const trades = (tradeResult.value ?? []).map(toCompactTrade);
  assert.ok(trades.length > 0, "search_trades fuzzy name match should find at least one result");
  assert.ok(
    trades.every((t: { id: number; name: string }) => typeof t.id === "number" && t.name),
    "each trade needs id + name",
  );
  console.log(`PASS: search_trades name='maint' returned ${trades.length} results (${tradeLatency}ms)`);

  const t11 = Date.now();
  const assetsRaw = await apiFetch(`/v3/odata/workorders(354456038)`, {
    $select: "Id,AssetCount",
    $expand: `Assets($select=${ASSET_SELECT};$top=${ASSET_CAP})`,
  });
  const assetsLatency = Date.now() - t11;
  const assets = (assetsRaw.Assets ?? []).map(toCompactAsset);
  const assetsTotalCount = assetsRaw.AssetCount ?? assets.length;
  assert.strictEqual(assetsTotalCount, 60, "known 60-asset work order should report totalCount=60");
  assert.strictEqual(assets.length, 50, "assets list should be capped at ASSET_CAP");
  assert.ok(assetsTotalCount > assets.length, "truncated should be true when totalCount exceeds the cap");
  assert.ok(
    assets.every((a: { id: number }) => typeof a.id === "number"),
    "every asset needs an id",
  );
  console.log(
    `PASS: get_work_order_assets(354456038) returned ${assets.length}/${assetsTotalCount} assets, truncated (${assetsLatency}ms)`,
  );

  const ctx = await getWorkOrderContext(354456038);
  assert.strictEqual(ctx.id, 354456038, "context carries the work order fields");
  assert.strictEqual(ctx.assets.totalCount, 60, "context reports the real asset total");
  assert.strictEqual(ctx.assets.items.length, 50, "context caps assets at ASSET_CAP");
  assert.ok(ctx.notesTruncated || ctx.notes !== null, "notes present unless throttled");
  console.log(
    `PASS: get_work_order_context(354456038) returned ${ctx.assets.count} assets, notesTruncated=${ctx.notesTruncated}`,
  );

  const t12 = Date.now();
  const activitiesData = await apiFetch(`/v3/odata/workorders(355703118)/workactivities`, {
    $select: ACTIVITY_SELECT,
  });
  const activitiesLatency = Date.now() - t12;
  const activities = (activitiesData.value ?? []).map(toCompactActivity);
  assert.ok(activities.length >= 1, "known activity work order should return at least one activity");
  assert.strictEqual(
    activities[0].resolutionCode,
    "INCOMPLETE",
    "known activity should have resolutionCode INCOMPLETE",
  );
  assert.strictEqual(
    activities[0].technician,
    "Leum Fahey",
    "known activity should resolve technician from User.FullName",
  );
  console.log(
    `PASS: get_work_order_activities(355703118) returned ${activities.length} activities (${activitiesLatency}ms)`,
  );

  const t14 = Date.now();
  const countFilter = { $filter: "Trade eq 'HVAC'", $count: "true" };
  const [counted, sampled] = await Promise.all([
    apiFetch("/v3/odata/workorders", { ...countFilter, $top: "0" }),
    apiFetch("/v3/odata/workorders", { ...countFilter, $top: "1", $select: "Id" }),
  ]);
  const countLatency = Date.now() - t14;
  assert.strictEqual((counted.value ?? []).length, 0, "countOnly ($top=0) should return no rows");
  assert.ok(counted["@odata.count"] > 0, "countOnly should report a positive HVAC totalCount");
  assert.strictEqual(counted["@odata.count"], sampled["@odata.count"], "countOnly total should match a normal page's");
  console.log(`PASS: search_work_orders countOnly totalCount=${counted["@odata.count"]}, no rows (${countLatency}ms)`);

  const t16 = Date.now();
  const idFilter = buildFilter({ tradeId: 120880, categoryId: 14349 } as any);
  const textFilter = buildFilter({ description: "asset", priority: "high" } as any);
  const unionFilter = buildFilter({ locationName: "union" } as any);
  const [byIds, byText, byLoc] = await Promise.all([
    apiFetch("/v3/odata/workorders", { $filter: idFilter!, $select: "Id,TradeId,CategoryId", $top: "10" }),
    apiFetch("/v3/odata/workorders", {
      $filter: textFilter!,
      $select: "Id,Description,Priority",
      $top: "10",
      $count: "true",
    }),
    apiFetch("/v3/odata/workorders", {
      $filter: unionFilter!,
      $select: "Id",
      $expand: "Location($select=Name)",
      $top: "10",
    }),
  ]);
  assert.ok(byIds.value.length > 0, "tradeId+categoryId should find work orders");
  assert.ok(
    byIds.value.every((w: any) => w.TradeId === 120880 && w.CategoryId === 14349),
    "every tradeId/categoryId result should match both IDs",
  );
  assert.ok(byText.value.length > 0, "description+priority should find work orders");
  assert.ok(
    byText.value.every((w: any) => /asset/i.test(w.Description) && w.Priority.toLowerCase() === "high"),
    "every description/priority result should match both (case-insensitive)",
  );
  assert.ok(byLoc.value.length > 0, "locationName should find work orders");
  assert.ok(
    byLoc.value.every((w: any) => /union/i.test(w.Location?.Name)),
    "every locationName result should be at a matching location (case-insensitive)",
  );
  console.log(
    `PASS: search_work_orders tradeId+categoryId=${byIds.value.length}, description+priority=${byText["@odata.count"]} (${Date.now() - t16}ms)`,
  );

  const t16b = Date.now();
  const recent = { dateFrom: "2026-11-01" };
  const [byNte, byNteMax, bySource] = await Promise.all([
    apiFetch("/v3/odata/workorders", {
      $filter: buildFilter({ ...recent, nteMin: 500 })!,
      $select: WORKORDER_SELECT,
      $expand: WORKORDER_EXPAND,
      $top: "10",
    }),
    apiFetch("/v3/odata/workorders", {
      $filter: buildFilter({ ...recent, nteMax: 100 })!,
      $select: "Id,Nte",
      $top: "10",
    }),
    apiFetch("/v3/odata/workorders", {
      $filter: buildFilter({ ...recent, source: "pm" })!,
      $select: "Id,Source",
      $top: "10",
    }),
  ]);
  assert.ok(byNte.value.length > 0, "nteMin should find work orders");
  assert.ok(
    byNte.value.every((w: any) => w.Nte >= 500),
    "every nteMin result should have Nte >= 500",
  );
  assert.ok(
    byNteMax.value.every((w: any) => w.Nte <= 100),
    "every nteMax result should have Nte <= 100",
  );
  assert.ok(
    bySource.value.length > 0 && bySource.value.every((w: any) => /^pm$/i.test(w.Source)),
    "source filter is case-insensitive and exact",
  );
  const compactNte = byNte.value.map(toCompactWorkOrder);
  assert.ok(
    compactNte.every((w: any) => typeof w.nte === "number" && w.source),
    "mapped nte and source are populated",
  );
  assert.ok(
    compactNte.every((w: any) => w.zip),
    "mapped zip comes from the Location expand",
  );
  console.log(`PASS: search_work_orders nte/source filters and cost/origin/location fields (${Date.now() - t16b}ms)`);

  const t17 = Date.now();
  const invData = await apiFetch("/v3/odata/invoices", {
    $filter: "Id eq 181404194",
    $select: INVOICE_SELECT,
    $expand: INVOICE_DETAIL_EXPAND,
    $top: "1",
  });
  const invoice = toCompactInvoiceDetail(invData.value[0]);
  assert.strictEqual(invoice.workOrderId, 368188453, "invoice links to its work order");
  assert.ok(invoice.labors.length > 0 && invoice.materials.length > 0, "invoice has labor and material lines");
  const invSearch = await apiFetch("/v3/odata/invoices", {
    $filter: buildInvoiceFilter({ status: "approved", workOrderId: 368188453 })!,
    $select: INVOICE_SELECT,
    $top: "5",
    $count: "true",
  });
  assert.ok(invSearch.value.map(toCompactInvoiceRow).every((i: { status: string }) => i.status === "APPROVED"));
  console.log(
    `PASS: get_invoice(181404194) ${invoice.labors.length} labor/${invoice.materials.length} material lines; search_invoices totalCount=${invSearch["@odata.count"]} (${Date.now() - t17}ms)`,
  );

  const t18 = Date.now();
  const propData = await apiFetch("/v3/odata/proposals", {
    $filter: "Id eq 27166394",
    $select: PROPOSAL_SELECT,
    $expand: PROPOSAL_EXPAND,
    $top: "1",
  });
  const proposal = toCompactProposal(propData.value[0]);
  assert.strictEqual(proposal.workOrderId, 369524337, "proposal links to its work order");
  assert.ok(proposal.categories.length > 0, "proposal has cost categories");
  const propSearch = await apiFetch("/v3/odata/proposals", {
    $filter: buildProposalFilter({ status: "Approved", workOrderId: 369524337 })!,
    $select: PROPOSAL_SELECT,
    $expand: PROPOSAL_EXPAND,
    $count: "true",
  });
  assert.ok(
    propSearch.value.some((p: { Id: number }) => p.Id === 27166394),
    "search finds the proposal by work order",
  );
  console.log(
    `PASS: get_proposal(27166394) ${proposal.categories.length} categories; search_proposals totalCount=${propSearch["@odata.count"]} (${Date.now() - t18}ms)`,
  );

  // The API throttles at ~40 requests/min per application and the checks above already use most of that,
  // so wait out the window before the multi-request grouping check.
  await new Promise((resolve) => setTimeout(resolve, 61_000));

  const t15 = Date.now();
  const grouped = await countWorkOrdersBy("status", "Trade eq 'HVAC'");
  const groupLatency = Date.now() - t15;
  assert.ok(grouped.groups.length >= 1, "status grouping should discover at least one status value");
  assert.ok(
    grouped.groups.every((g) => g.count > 0),
    "every discovered group should have a positive count",
  );
  assert.strictEqual(grouped.other, 0, "peel discovery should account for every HVAC work order");
  assert.strictEqual(grouped.totalCount, counted["@odata.count"], "grouped total should match the countOnly total");
  console.log(
    `PASS: count_work_orders groupBy=status ${grouped.groups.map((g) => `${g.value}=${g.count}`).join(", ")} (${groupLatency}ms)`,
  );

  console.log("\nAll checks passed.");
}

main().catch((error) => {
  console.error("FAIL:", error instanceof Error ? error.message : error);
  process.exit(1);
});
