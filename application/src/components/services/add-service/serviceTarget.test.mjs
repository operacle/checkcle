import assert from "node:assert/strict";
import { test } from "node:test";
import { zodResolver } from "@hookform/resolvers/zod";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

test("service form target validation", async (t) => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } });
  t.after(() => vite.close());

  const { LanguageProvider } = await vite.ssrLoadModule("/src/contexts/LanguageContext.tsx");
  const { useServiceSchema } = await vite.ssrLoadModule("/src/components/services/add-service/types.ts");
  const { mapFormDataToServiceData } = await vite.ssrLoadModule("/src/components/services/add-service/serviceFormUtils.ts");

  let resolve;
  function FormSchema() {
    resolve = zodResolver(useServiceSchema());
    return null;
  }
  renderToString(createElement(LanguageProvider, null, createElement(FormSchema)));

  function validate(type, url) {
    return resolve({ name: "Example", type, url, interval: "60", retries: "3" }, {}, {});
  }

  for (const [type, input, field, expected] of [
    ["http", " https://example.com/a%20b ", "url", "https://example.com/a%20b"],
    ["ping", "192.0.2.1 ", "host", "192.0.2.1"],
    ["tcp", "\texample.com ", "host", "example.com"],
    ["dns", " example.com\n", "domain", "example.com"],
  ]) {
    await t.test(`trims the ${type} target before saving`, async () => {
      const { errors, values } = await validate(type, input);
      assert.deepEqual(errors, {});
      assert.equal(mapFormDataToServiceData(values)[field], expected);
    });
  }

  for (const [kind, input] of [
    ["a blank", " \t "],
    ["an internally spaced", "example .com"],
  ]) {
    await t.test(`rejects ${kind} target`, async () => {
      const { errors } = await validate("ping", input);
      assert.ok(errors.url);
    });
  }
});
