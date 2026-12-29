"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

type BadgeLinkProps = Omit<ComponentProps<typeof Badge>, "render"> & {
  href: string;
};

export function BadgeLink({ href, ...props }: BadgeLinkProps) {
  return <Badge render={<Link href={href} />} {...props} />;
}
