// Run by .github/workflows/nightly-import.yml, so no web server is needed.
import { importPlaces } from "../lib/places";
import { importWebEvents } from "../lib/web-events";

async function main() {
  try {
    const { places, websites } = await importPlaces();
    console.log(`Imported ${places} places and found ${websites} websites.`);
  } catch (error) {
    // The events can still be read from websites already saved.
    console.error("Places import failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
  const results = await importWebEvents(30 * 60 * 1000);
  const found = results.filter((r) => r.result.endsWith("upcoming events")).length;
  console.log(`Checked ${results.length} websites; ${found} had events.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
