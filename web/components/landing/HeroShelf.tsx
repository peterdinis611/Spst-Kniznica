"use client";

import Link from "next/link";
import { useRef } from "react";
import type { PointerEvent } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { FlatCover } from "@/components/landing/FlatCover";
import type { CarouselBook } from "@/lib/catalog";

const FALLBACKS: CarouselBook[] = [
  {
    id: "fallback-1",
    title: "Psychológia peňazí",
    author: "Morgan Housel",
    accent: "#8FA888",
    secondary: "#E8F0E6",
  },
  {
    id: "fallback-2",
    title: "Ako funguje inovácia",
    author: "Matt Ridley",
    accent: "#1F4E8C",
    secondary: "#D8E8F0",
  },
  {
    id: "fallback-3",
    title: "1984",
    author: "George Orwell",
    accent: "#4d7356",
    secondary: "#d8e8d4",
  },
];

const SLOTS = [
  { left: "18%", top: "54%", rotate: -12, z: 10, width: "42%" },
  { left: "82%", top: "56%", rotate: 11, z: 20, width: "42%" },
  { left: "50%", top: "48%", rotate: 0, z: 30, width: "48%" },
] as const;

type HeroShelfProps = {
  books: CarouselBook[];
};

export function HeroShelf({ books }: HeroShelfProps) {
  const reduceMotion = useReducedMotion();
  const frame = useRef<HTMLDivElement>(null);
  const rotateX = useSpring(useMotionValue(0), { bounce: 0, duration: 0.45 });
  const rotateY = useSpring(useMotionValue(0), { bounce: 0, duration: 0.45 });

  const shelf = [books[2], books[1], books[0]].map(
    (book, index) => book ?? FALLBACKS[index],
  );

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion || !frame.current) return;
    const rect = frame.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    rotateY.set(px * 10);
    rotateX.set(py * -8);
  }

  function onPointerLeave() {
    rotateX.set(0);
    rotateY.set(0);
  }

  return (
    <div
      ref={frame}
      data-tour="hero-shelf"
      className="relative mx-auto h-[22rem] w-full max-w-[26rem] sm:h-[26rem] lg:h-[30rem] lg:max-w-none"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      style={{ perspective: 1200 }}
    >
      <motion.div
        className="absolute inset-0"
        style={
          reduceMotion
            ? undefined
            : { rotateX, rotateY, transformStyle: "preserve-3d" }
        }
      >
        {shelf.map((book, index) => {
          const slot = SLOTS[index];
          if (!book || !slot) return null;
          const href = book.id.startsWith("fallback-")
            ? "/books"
            : `/books/${book.id}`;
          return (
            <div
              key={book.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: slot.left,
                top: slot.top,
                width: slot.width,
                zIndex: slot.z,
                maxWidth: "13rem",
              }}
            >
              <motion.div
                initial={
                  reduceMotion
                    ? false
                    : { opacity: 0, y: 24, rotate: slot.rotate }
                }
                animate={{ opacity: 1, y: 0, rotate: slot.rotate }}
                transition={{
                  type: "spring",
                  bounce: 0,
                  duration: 0.55,
                  delay: reduceMotion ? 0 : 0.08 * index,
                }}
              >
                <Link
                  href={href}
                  prefetch="navigation"
                  className="apple-press block"
                  aria-label={`${book.title}, ${book.author}`}
                >
                  <FlatCover
                    title={book.title}
                    author={book.author}
                    accent={book.accent}
                    secondary={book.secondary}
                    className="rounded-[1.15rem] shadow-[0_28px_60px_rgba(14,26,36,0.18)]"
                  />
                </Link>
              </motion.div>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}
