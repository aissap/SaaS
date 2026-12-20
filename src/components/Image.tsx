"use client";

import * as React from "react";
import NextImage from "next/image";
import { cn } from "./ui";

interface ImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src: string;
  alt?: string;
  className?: string;
  width?: number;
  height?: number;
  fill?: boolean;
  priority?: boolean;
}

export function Image({ src, alt, className, width, height, fill, priority, ...props }: ImageProps): React.JSX.Element {
  return (
    <NextImage
      src={src}
      alt={alt || ""}
      className={cn("block", className)}
      width={width}
      height={height}
      fill={fill}
      priority={priority}
      {...props}
    />
  );
}
