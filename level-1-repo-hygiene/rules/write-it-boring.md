# Write it boring: bad and good pairs

Each pair shows a habit coding agents fall into, followed by the boring version. The test for every one: could a new joiner change this on their first day without asking anyone?

## 1. A wrapper for one caller

Bad:
```ts
class InvoiceFormatter {
  constructor(private readonly opts: { currency: string; locale: string }) {}
  format(amount: number) {
    return new Intl.NumberFormat(this.opts.locale, { style: "currency", currency: this.opts.currency }).format(amount);
  }
}
const label = new InvoiceFormatter({ currency: "GBP", locale: "en-GB" }).format(total);
```

Good:
```ts
const label = formatMoney(total, "GBP"); // the repo's existing helper
```

## 2. A boolean flag parameter

Bad:
```ts
function loadOrders(orgId: string, includeArchived = false, forExport = false) { ... }
```

Good: two functions with names that say what they do, or one function and the caller filters.
```ts
function loadOpenOrders(orgId: string) { ... }
function loadOrdersForExport(orgId: string) { ... }
```

## 3. Defensive code for a state that cannot happen

Bad:
```ts
const name = user?.profile?.name ?? user?.email ?? "Unknown";
try {
  await saveOrder(order);
} catch (e) {
  console.warn("save failed, continuing", e);
}
```

Good: the type says `user.profile` exists, so use it. A failed save is a real failure.
```ts
const name = user.profile.name;
await saveOrder(order);
```

## 4. Clever control flow

Bad:
```ts
const status = !doc ? "missing" : doc.signed ? (doc.expired ? "expired" : "valid") : "unsigned";
const byOrg = rows.reduce((acc, r) => ({ ...acc, [r.orgId]: [...(acc[r.orgId] ?? []), r] }), {});
```

Good:
```ts
function documentStatus(doc: Doc | undefined) {
  if (!doc) return "missing";
  if (!doc.signed) return "unsigned";
  if (doc.expired) return "expired";
  return "valid";
}

const byOrg = new Map<string, Row[]>();
for (const row of rows) {
  const list = byOrg.get(row.orgId) ?? [];
  list.push(row);
  byOrg.set(row.orgId, list);
}
```

## 5. A near-duplicate helper

Bad: a new `countUniqueOrders` beside an existing `countDistinctOrders` that differs in one edge case. The two drift and every fix lands in only one of them.

Good: find the existing helper (`git grep` the concept, not only the name), extend it, and add a test for the new case.

## 6. Something new to the repo

Bad: adding `zod`, `lodash/fp`, a class hierarchy, generators or a decorator in a codebase that uses none of them, because it feels neater for this one change.

Good: use what the repo already uses. If a new tool really is better, that is a separate, deliberate change with its own spec.
