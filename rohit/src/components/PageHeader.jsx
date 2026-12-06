import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

export default function PageHeader({ eyebrow, title, description, actions, image, imageAlt = "", className }) {
  return (
    <header className={cn("border-b border-border", className)}>
      <div className={cn("grid items-stretch", image && "lg:grid-cols-[1.5fr_1fr]")}>
        <div className="min-w-0 px-5 py-10 sm:px-8 sm:py-12">
          {eyebrow && <div className="tc-label mb-4">{eyebrow}</div>}
          <h1 className="tc-display max-w-2xl text-[30px] leading-[1.06] sm:text-[42px]">{title}</h1>
          {description && (
            <p className="mt-4 max-w-xl text-[13.5px] leading-relaxed text-muted-foreground">{description}</p>
          )}
          {actions && <div className="mt-6 flex flex-wrap items-center gap-2.1">{actions}</div>}
        </div>
        {image && (
          <div className="relative hidden border-l border-border lg:block">
            <Image
              src={image}
              alt={imageAlt}
              fittingType="fill"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        )}
      </div>
    </header>
  );
}