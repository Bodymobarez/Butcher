import { spawnSync } from "child_process";
import { join } from "path";

const siteId = "992674df-b91f-46b3-a680-e7e8d4f7d89a";
const domain = "butcher.adsolutions-eg.com";
const runJs = join(process.cwd(), "node_modules/netlify-cli/bin/run.js");

function call(method, data) {
  const result = spawnSync(
    process.execPath,
    [runJs, "api", method, "--data", JSON.stringify(data)],
    { encoding: "utf8" }
  );
  const text = `${result.stdout || ""}${result.stderr || ""}`;
  return { status: result.status, text };
}

// Try several payload shapes Netlify CLI has used over versions
const attempts = [
  ["updateSite", { site_id: siteId, body: { custom_domain: domain } }],
  ["updateSite", { site_id: siteId, custom_domain: domain }],
  ["configureDomain", { site_id: siteId, domain }],
  ["createSiteDomain", { site_id: siteId, domain }],
];

for (const [method, data] of attempts) {
  console.log(`Trying ${method}...`);
  const { status, text } = call(method, data);
  const start = text.indexOf("{");
  if (status === 0 && start >= 0) {
    try {
      const json = JSON.parse(text.slice(start));
      console.log(
        "OK",
        JSON.stringify(
          {
            name: json.name,
            custom_domain: json.custom_domain,
            ssl_url: json.ssl_url,
            url: json.url,
          },
          null,
          2
        )
      );
      process.exit(0);
    } catch {
      console.log(text.slice(0, 500));
    }
  } else {
    console.log(text.replace(/\s+/g, " ").slice(0, 300));
  }
}

// Always print current site state
const site = call("getSite", { site_id: siteId });
const start = site.text.indexOf("{");
if (start >= 0) {
  try {
    const json = JSON.parse(site.text.slice(start));
    console.log(
      "Current site:",
      JSON.stringify(
        {
          name: json.name,
          custom_domain: json.custom_domain,
          ssl_url: json.ssl_url,
          url: json.url,
          domain_aliases: json.domain_aliases,
        },
        null,
        2
      )
    );
  } catch {
    console.log(site.text.slice(0, 800));
  }
}
process.exit(1);
