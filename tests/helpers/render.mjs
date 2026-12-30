/* Renders a component of the site to HTML in a test, as the server does: Node loads the .tsx files through TypeScript's
   own transpiler and resolves the `@/` alias, so a test reads what a visitor gets and not how the file is written. The same helper as krizaka.com's. */
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { DomUtils, parseDocument } from "htmlparser2";
import ts from "typescript";

const ROOT = join(import.meta.dirname, "..", "..");
const EXTENSIONS = ["", ".ts", ".tsx", ".json"];
const onDisk = (path) => EXTENSIONS.map((ext) => path + ext).find((file) => /\.\w+$/.test(file) && existsSync(file));
const LOCAL_FONT = "data:text/javascript,export default () => ({ variable: '' });";
const own = (url) => url?.startsWith("file:") && !url.includes("/node_modules/");

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/"))
      return { url: pathToFileURL(onDisk(join(ROOT, specifier.slice(2)))).href, shortCircuit: true };
    if (specifier.startsWith(".") && own(context.parentURL)) {
      const file = onDisk(fileURLToPath(new URL(specifier, context.parentURL)));
      if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
    }
    // Next's compiler replaces the call that loads a face; run as it is, it throws.
    if (specifier === "next/font/local") return { url: LOCAL_FONT, shortCircuit: true };
    // Next ships no `exports` map: its entry points are files.
    if (/^next\/[\w-]+$/.test(specifier)) return next(`${specifier}.js`, context);
    return next(specifier, context);
  },
  load(url, context, next) {
    // A stylesheet draws nothing here.
    if (url.endsWith(".css")) return { format: "module", source: "", shortCircuit: true };
    // The functions `require` theirs, which Node reads by itself.
    if (own(url) && url.endsWith(".json") && !context.conditions.includes("require"))
      return {
        format: "module",
        source: `export default ${readFileSync(fileURLToPath(url), "utf8")}`,
        shortCircuit: true,
      };
    if (!own(url) || !/\.tsx?$/.test(url)) return next(url, context);
    const fileName = fileURLToPath(url); // its extension says whether `<T>` opens an element
    const { outputText } = ts.transpileModule(readFileSync(fileName, "utf8"), {
      fileName,
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  },
});

// The trailing slash of the site's settings, which a build of Next writes into its links.
process.env.__NEXT_TRAILING_SLASH = "true";
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime.js");
const { ThemeProvider } = await import("@krizaka/ui/theme");
const { PathnameContext } = await import("next/dist/shared/lib/hooks-client-context.shared-runtime.js");

/** The HTML of a component (the export `name` of `file`) at `address`, in the language of that path. */
export async function renderAt(file, address, props = {}, name = "default") {
  const { getDictionary } = await import("@/lib/i18n");
  const { I18nProvider } = await import("@/app/components/I18nProvider");
  const { [name]: Component } = await import(`@/${file}`);
  const locale = address.split("/")[1];
  const element = createElement(Component, props);
  const page = createElement(I18nProvider, { locale, messages: getDictionary(locale) }, element);
  const themed = createElement(ThemeProvider, null, page);
  const routed = createElement(PathnameContext.Provider, { value: address }, themed);
  return renderToStaticMarkup(
    createElement(AppRouterContext.Provider, { value: { push() {}, prefetch() {} } }, routed),
  );
}

/** The HTML of a chapter's or a basic's text (its MDX), drawn as its page draws it. */
export async function renderText(source, locale) {
  const { MDXRemote } = await import("next-mdx-remote/rsc");
  const { default: remarkGfm } = await import("remark-gfm");
  const { mdxComponentsFor } = await import("@/app/components/pages/mdx");
  const { getDictionary } = await import("@/lib/i18n");
  const { I18nProvider } = await import("@/app/components/I18nProvider");
  const options = { mdxOptions: { remarkPlugins: [remarkGfm] } };
  const text = await MDXRemote({ source, components: mdxComponentsFor(locale), options });
  return renderToStaticMarkup(
    createElement(I18nProvider, { locale, messages: getDictionary(locale) }, createElement(ThemeProvider, null, text)),
  );
}

/** The words of a piece of HTML, as a reader sees them: no tag, entities decoded. */
export const wordsOf = (html) => DomUtils.textContent(parseDocument(html));

/** The links of a piece of HTML, in order: address and words, without what a drawing says. */
export function linksOf(html) {
  const document = parseDocument(html);
  DomUtils.getElementsByTagName("svg", document).forEach(DomUtils.removeElement);
  return DomUtils.getElementsByTagName("a", document).map((link) => ({
    href: link.attribs.href,
    words: DomUtils.textContent(link).trim(),
  }));
}
