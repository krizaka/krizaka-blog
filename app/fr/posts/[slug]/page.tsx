import { retiredRoute } from "@/app/components/pages/retiredRoute";
import { retiredSlugs } from "@/lib/retired";

const route = retiredRoute("fr", ({ slug }: { slug: string }) => slug);
export const dynamicParams = false;

/* Only the stubs of the retired posts (lib/retired.ts): a removed post's address goes to its chapter, a shelf post's to /basics/.
   The live posts are at /basics/<slug>/. `output: export` needs one param: with nothing, a placeholder that renders the 404. */
export const generateStaticParams = () => {
  const params = retiredSlugs().map((slug) => ({ slug }));
  return params.length ? params : [{ slug: "_" }];
};
export const generateMetadata = route.generateMetadata;
export default route.Page;
