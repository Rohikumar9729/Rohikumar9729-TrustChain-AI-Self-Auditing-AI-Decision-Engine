import { cloneElement } from "react";

const variants = {
  default: "bg-primary text-primary-foreground hover:opacity-90",
  outline: "border border-border bg-background hover:bg-accent",
};

export function Button({ asChild = false, variant = "default", className = "", children, ...props }) {
  const classes = `inline-flex items-center justify-center rounded-md px-4 py-2 text-sm transition-colors disabled:pointer-events-none disabled:opacity-50 ${variants[variant] || variants.default} ${className}`;
  if (asChild) return cloneElement(children, { ...props, className: `${classes} ${children.props.className || ""}` });
  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}
