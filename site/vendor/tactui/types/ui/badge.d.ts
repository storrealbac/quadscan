import { useRender } from "@base-ui/react/use-render";
type BadgeVariantProps = {
    variant?: "default" | "secondary" | "destructive" | "outline" | "ghost" | "link" | null;
};
declare function badgeVariants({ variant, className, }?: BadgeVariantProps & {
    className?: string;
}): string;
declare function Badge({ className, variant, render, ...props }: useRender.ComponentProps<"span"> & BadgeVariantProps): import("react").ReactElement<unknown, string | import("react").JSXElementConstructor<any>>;
export { Badge, badgeVariants };
