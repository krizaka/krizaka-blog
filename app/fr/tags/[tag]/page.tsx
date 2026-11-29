import { tagsRoute } from "@/app/components/pages/retiredRoute";

const route = tagsRoute("fr");
export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
