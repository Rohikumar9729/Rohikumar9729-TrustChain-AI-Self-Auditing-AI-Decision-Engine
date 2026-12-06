import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

export default function PhotoBand({ src, alt = "", caption, className, height = "h-44", position = "center" }) {
  return (
    <figure className={cn("min-w-0", className)}>
      <div className={cn("tc-frame relative w-full", height)}>
        <Image
          src={src}
          alt={alt}
          fittingType="fill"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: position }}
        />
      </div>
      {caption && (
        <figcaption className="mt-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{caption}</figcaption>
      )}
    </figure>
  );
}