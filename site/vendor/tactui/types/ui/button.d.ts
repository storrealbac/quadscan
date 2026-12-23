import { Button as ButtonPrimitive } from "@base-ui/react/button";
type ButtonVariant = "default" | "outline" | "secondary" | "ghost" | "destructive" | "link";
type ButtonSize = "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg";
type ButtonVariantProps = {
    variant?: ButtonVariant | null;
    size?: ButtonSize | null;
};
declare function buttonVariants({ variant, size, className, }?: ButtonVariantProps & {
    className?: string;
}): string;
declare function Button({ className, variant, size, ...props }: ButtonPrimitive.Props & ButtonVariantProps): import("react").JSX.Element;
export { Button, buttonVariants };
