import type { ImgHTMLAttributes } from "react";

const widths: Record<string, number[]> = {
  "hero-studio": [640, 960, 1280],
  "project-nebula": [640, 960, 1280],
  "project-pulse": [640, 960, 1280],
  "project-forge": [640, 960, 1280],
  "about-studio": [640, 960, 1248],
};

export function imageSources(src: string): string | undefined {
  const stem = src.split("/").pop()?.replace(/\.jpg$/, "") ?? "";
  return widths[stem]?.map((width) => `/images/${stem}-${width}.webp ${width}w`).join(", ");
}

// The JPEG stays as a fallback; only artwork with generated variants gets a source set.
export default function ResponsiveImage({ src, alt, sizes = "100vw", ...props }: ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string }) {
  const sources = imageSources(src);
  return (
    <picture className="contents">
      {sources && <source type="image/webp" srcSet={sources} sizes={sizes} />}
      <img src={src} alt={alt} decoding="async" {...props} />
    </picture>
  );
}