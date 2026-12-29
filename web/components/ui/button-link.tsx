"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type ButtonLinkProps = Omit<
  ComponentProps<typeof Button>,
  "render" | "nativeButton"
> & {
  href: string;
  prefetch?: ComponentProps<typeof Link>["prefetch"];
};

export function ButtonLink({ href, prefetch, ...props }: ButtonLinkProps) {
  return (
    <Button
      nativeButton={false}
      render={<Link href={href} prefetch={prefetch} />}
      {...props}
    />
  );
}
