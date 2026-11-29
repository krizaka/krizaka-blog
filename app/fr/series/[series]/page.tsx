import { retiredRoute } from "@/app/components/pages/retiredRoute";
import { retiredSeriesIds } from "@/lib/retired";

const route = retiredRoute("fr", ({ series }: { series: string }) => `series:${series}`);
export const dynamicParams = false;

/* A series is retired: its address is a stub to the story (the home) or to « Les bases » (lib/redirects.json, `series:<id>`). */
export const generateStaticParams = () => {
  const params = retiredSeriesIds().map((series) => ({ series }));
  return params.length ? params : [{ series: "_" }];
};
export const generateMetadata = route.generateMetadata;
export default route.Page;
