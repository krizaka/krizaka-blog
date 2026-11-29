import { postsRoute } from "@/app/components/pages/retiredRoute";

const route = postsRoute("en");
export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
