import { readFile } from "node:fs/promises";

const key = "6ba19139c8e1d91ab1e7d1fe370b2dbb";
const origin = "https://jadentrig.github.io/smooth-groove";
const urls = JSON.parse(await readFile(new URL("../out/urls.json", import.meta.url), "utf8"));

const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: "jadentrig.github.io",
    key,
    keyLocation: `${origin}/${key}.txt`,
    urlList: urls,
  }),
});
const text = await response.text();
console.log(response.status, text.slice(0, 500));
if (!response.ok && response.status !== 202) process.exit(1);
