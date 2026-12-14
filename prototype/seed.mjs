import { parse } from "yaml";
import { readFileSync, writeFileSync } from "node:fs";
const { days, budget, fx } = parse(readFileSync("../data/trip.yaml", "utf8"));
writeFileSync(
  "trip.json",
  JSON.stringify({
    budget,
    fx,
    days: days.map(({ title, stops }) => ({
      title,
      stops: stops.map(({ name, time, transport, notes, maps }) => ({
        name,
        time,
        transport,
        notes,
        maps: maps?.startsWith("https://maps.google.com/") ? maps : null,
      })),
    })),
  }),
);
