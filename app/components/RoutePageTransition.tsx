"use client";

/* The page change of the blog: @krizaka/ui's PageTransition, keyed by the address, so only a change of page fades (never a section
   of the same page). Its opacity-only form is in globals.css; the other language is another document, which the browser fades. */

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PageTransition } from "@krizaka/ui/motion";

export function RoutePageTransition({ children }: Readonly<{ children: ReactNode }>) {
  return <PageTransition routeKey={usePathname()}>{children}</PageTransition>;
}
