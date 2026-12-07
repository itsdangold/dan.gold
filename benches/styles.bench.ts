import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import * as sass from "sass";
import { bench, describe } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);

// Stylesheets are read once up front so the benchmark measures Sass, not disk reads.
const stylesDir = join(root, "src/styles");
const styles = new Map(
  readdirSync(stylesDir).map((name) => [name, readFileSync(join(stylesDir, name), "utf8")]),
);
const inMemoryImporter: sass.Importer<"sync"> = {
  canonicalize(url) {
    const name = url.replace(/^(\.\/|styles:)/, "");
    return styles.has(name) ? new URL(`styles:${name}`) : null;
  },
  load(url) {
    return { contents: styles.get(url.pathname)!, syntax: "scss" };
  },
};
const compileStyles = () =>
  sass.compileString(styles.get("main.scss")!, {
    importer: inMemoryImporter,
    url: new URL("styles:main.scss"),
  });
const compiledCss = compileStyles().css;
// Same cssnano setup as the production build.
const postcssConfig = require(join(root, "postcss.config.cjs"));
const cssProcessor = postcss(postcssConfig.plugins);

describe("styles", () => {
  bench("compile main.scss", () => {
    compileStyles();
  });

  bench("minify css with cssnano", async () => {
    await cssProcessor.process(compiledCss, { from: undefined });
  });
});
