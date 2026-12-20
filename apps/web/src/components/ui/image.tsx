import type { ComponentProps } from "react";

type ImageProps = ComponentProps<"img"> & {
  alt: string;
  /** Above the fold: load at once instead of when scrolled near. */
  priority?: boolean;
};

/** Plain <img> with width/height set (no layout jump) and lazy loading unless marked priority. */
export function Image({ priority, loading, alt, ...props }: ImageProps) {
  return <img alt={alt} loading={loading ?? (priority ? "eager" : "lazy")} decoding="async" {...props} />;
}
