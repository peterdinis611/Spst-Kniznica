import { createRequire } from "node:module";
import path from "node:path";
import type { NextConfig } from "next";

const requireFromConfig = createRequire(import.meta.url);

/** Browser entries that Redact replaces. Paths are relative to @tanstack/redact/next. */
const entries = {
  react: "./react.js",
  "react/jsx-runtime": "../react/jsx-runtime.js",
  "react/jsx-dev-runtime": "../react/jsx-runtime.js",
  "react/compiler-runtime": "../react/compiler-runtime.js",
  "react-dom": "../dom/index.js",
  "react-dom/client": "./client.js",
  "react-dom/test-utils": "../dom/test-utils.js",
  "react-dom/server": "../server/index.js",
  "react-dom/server.browser": "../server/index.js",
  "react-dom/server.edge": "../server/index.js",
  "react-dom/server.node": "../server/index.js",
  "react-dom/server.bun": "../server/index.js",
  scheduler: "../scheduler/index.js",
} as const;

type RedactEntry = keyof typeof entries;

type RedactLoader = {
  loader: string;
  options: {
    target: string;
    defaultExport: boolean;
  };
};

type Next15Rule = {
  browser: {
    loaders: RedactLoader[];
  };
};

type Next16Rule = {
  condition: {
    all: Array<"browser" | { path: RegExp }>;
  };
  loaders: RedactLoader[];
};

function redactNextFile(relativePath: string): string {
  const nextAdapter = requireFromConfig.resolve("@tanstack/redact/next");
  return path.join(path.dirname(nextAdapter), relativePath);
}

function loaderFor(name: RedactEntry): RedactLoader[] {
  return [
    {
      loader: redactNextFile("./loader.cjs"),
      options: {
        target: redactNextFile(entries[name]),
        defaultExport:
          name === "react" ||
          name === "react-dom" ||
          name === "react-dom/client" ||
          name.startsWith("react-dom/server"),
      },
    },
  ];
}

/**
 * Same Turbopack wiring as @tanstack/redact/next, without the webpack fallback.
 * Upstream 0.5.1 still rejects Next 16.5, so this local adapter accepts 16.5
 * and keeps the package itself unpatched.
 */
export function withRedact(config: NextConfig): NextConfig {
  const version = requireFromConfig("next/package.json").version as string;
  const major = Number(version.split(".")[0]);
  if (!/^(?:15\.5|16\.[0-5])\.\d+$/.test(version)) {
    throw new Error(
      `withRedact supports stable Next.js 15.5 and 16.0 through 16.5, received ${version}`,
    );
  }

  const rules: Record<string, unknown> = { ...config.turbopack?.rules };
  if (major >= 16) {
    const existing = rules["*.js"];
    rules["*.js"] = existing ? [existing].flat() : [];
  }

  for (const name of Object.keys(entries) as RedactEntry[]) {
    const [pkg, subpath = "index"] = name.split("/");
    const loaders = loaderFor(name);
    if (major >= 16) {
      const jsRules = rules["*.js"];
      if (!Array.isArray(jsRules)) {
        throw new Error("Expected Turbopack *.js rules to be an array on Next 16");
      }
      const rule: Next16Rule = {
        condition: {
          all: [
            "browser",
            {
              path: new RegExp(
                `(?:^|/)node_modules/(?:next/dist/compiled/)?${pkg}(?:-experimental)?/${subpath}\\.js$`,
              ),
            },
          ],
        },
        loaders,
      };
      jsRules.push(rule);
    } else {
      for (const compiled of [
        pkg,
        `next/dist/compiled/${pkg}`,
        `next/dist/compiled/${pkg}-experimental`,
      ]) {
        const glob = `**/node_modules/${compiled}/${subpath}.js`;
        if (glob in rules) {
          throw new Error(`Conflicting Turbopack rule for ${glob}`);
        }
        const rule: Next15Rule = { browser: { loaders } };
        rules[glob] = rule;
      }
    }
  }

  if (version.startsWith("16.2.")) {
    const jsRules = rules["*.js"];
    if (!Array.isArray(jsRules)) {
      throw new Error("Expected Turbopack *.js rules to be an array on Next 16");
    }
    jsRules.push({
      condition: {
        all: [
          "browser",
          {
            path: /(?:^|\/)node_modules\/next\/dist\/(?:esm\/)?client\/dev\/debug-channel\.js$/,
          },
          "development",
        ],
      },
      loaders: [{ loader: redactNextFile("./dev-cache-loader.cjs") }],
    } satisfies {
      condition: { all: Array<string | { path: RegExp }> };
      loaders: { loader: string }[];
    });
  }

  return {
    ...config,
    turbopack: {
      ...config.turbopack,
      rules: rules as NonNullable<NextConfig["turbopack"]>["rules"],
    },
  };
}
