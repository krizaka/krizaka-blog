import { retiredRoute } from "@/app/components/pages/retiredRoute";
import { pageKey, retiredPagesUnder } from "@/lib/retired";

const route = retiredRoute("fr", ({ tag }: { tag: string }) => pageKey(`/tags/${tag}/`));
export const dynamicParams = false;

/* The topic pages are removed (krizaka-blog#123): each address is a stub to the chapter that absorbed it, a shelf post, or the story. */
export const generateStaticParams = () => retiredPagesUnder("/tags/").map((tag) => ({ tag }));
export const generateMetadata = route.generateMetadata;
export default route.Page;
