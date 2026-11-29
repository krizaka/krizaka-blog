import { chapterRoute } from "@/app/components/pages/chapterRoute";

const route = chapterRoute("en");
export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
