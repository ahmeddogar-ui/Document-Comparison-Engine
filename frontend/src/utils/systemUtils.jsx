import { addDays, format, isAfter, isBefore, isWithinInterval, subDays } from "date-fns";

export const cities = [
  "Toronto",
  "Vancouver",
  "Calgary",
  "Montreal",
  "Ottawa",
  "Edmonton",
  "Mississauga",
  "Brampton",
];
export const buildings = [
  "Maple Heights",
  "Harbour Point",
  "Cedar Gardens",
  "Lakeside Residences",
  "Skyline Tower",
  "Granville Place",
  "Riverview Court",
  "Summit Square",
];
export const components = [
  { key: "Plumbing", warrantyYears: 5 },
  { key: "Electrical", warrantyYears: 5 },
  { key: "HVAC", warrantyYears: 10 },
  { key: "Appliances", warrantyYears: 3 },
  { key: "Windows & Doors", warrantyYears: 10 },
  { key: "Flooring", warrantyYears: 5 },
  { key: "Roof", warrantyYears: 10 },
  { key: "Paint", warrantyYears: 3 },
];
export const statuses = [
  "Open",
  "In Review",
  "Assigned",
  "Awaiting Insurance",
  "Approved",
  "Rejected",
  "In Progress",
  "Completed",
  "Escalated",
];
export const priorities = ["Low", "Medium", "High", "Critical"];
export const serviceProviders = [
  "FixRight Inc.",
  "GreenLeaf Services",
  "Metro Repairs",
  "Polar HVAC",
  "BrightSpark Electric",
  "ClearFlow Plumbing",
];
export const insuranceProviders = ["NorthShield", "MapleSure", "UrbanGuard", "TrueCover"];

export function seededRandom(seed) {
  let x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export function generateRequests(n = 1200) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const city = cities[i % cities.length];
    const building = buildings[i % buildings.length];
    const comp = components[i % components.length];
    const status = statuses[Math.floor(seededRandom(i + 3) * statuses.length)];
    const priority = priorities[Math.floor(seededRandom(i + 7) * priorities.length)];
    const sp = serviceProviders[Math.floor(seededRandom(i + 11) * serviceProviders.length)];
    const ip = insuranceProviders[Math.floor(seededRandom(i + 17) * insuranceProviders.length)];
    const ownerId = (i % 320) + 1;
    const propertyId = (i % 800) + 1000;
    const baseDate = subDays(new Date(), Math.floor(seededRandom(i + 23) * 365));
    const createdAt = baseDate;
    const resolvedAt = seededRandom(i + 29) > 0.55 ? addDays(baseDate, Math.floor(seededRandom(i + 31) * 40)) : null;
    const estimate = Math.round(200 + seededRandom(i + 37) * 3800);
    const approved = ["Approved", "Completed"].includes(status) && seededRandom(i + 41) > 0.2;
    const slaDays = ["Critical", "High"].includes(priority) ? 7 : 14;
    const dueAt = addDays(createdAt, slaDays);
    const breached = !resolvedAt ? isAfter(new Date(), dueAt) : isAfter(resolvedAt, dueAt);

    out.push({
      id: i + 1,
      city,
      building,
      propertyId,
      ownerId,
      component: comp.key,
      warrantyYears: comp.warrantyYears,
      status,
      priority,
      serviceProvider: sp,
      insuranceProvider: ip,
      estimate,
      approved,
      breached,
      createdAt,
      resolvedAt,
    });
  }
  return out;
}

export const ALL_REQUESTS = generateRequests(1600);

export function within(date, range) {
  if (!range?.from && !range?.to) return true;
  if (range?.from && range?.to) return isWithinInterval(date, { start: range.from, end: range.to });
  if (range?.from && !range?.to) return isAfter(date, range.from);
  if (!range?.from && range?.to) return isBefore(date, range.to);
  return true;
}

export function numberFormat(n) {
  return new Intl.NumberFormat().format(n);
}

export function runSelfTests(data, kpis, extras) {
  const results = [];
  results.push({ name: "Has data", pass: Array.isArray(data) && data.length >= 1000, details: `len=${data.length}` });
  results.push({
    name: "KPIs numeric",
    pass: ["total", "open", "breached", "avgResolution", "approvalRate"].every((k) => typeof kpis[k] === "number"),
  });
  results.push({ name: "City aggregation non-empty", pass: (extras.requests_by_city?.length ?? 0) > 0 });
  results.push({ name: "Priority buckets present", pass: (extras.request_by_priority?.length ?? 0) >= 3 });
  const sample = data[0];
  results.push({
    name: "Record shape",
    pass: ["city", "building", "component", "status", "priority"].every((k) => k in sample),
  });
  return results;
}