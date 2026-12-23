import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
type ToggleVariantProps = {
    variant?: "default" | "outline" | null;
    size?: "default" | "sm" | "lg" | null;
};
declare function toggleVariants({ variant, size, className, }?: ToggleVariantProps & {
    className?: string;
}): string;
declare function Toggle({ className, variant, size, ...props }: TogglePrimitive.Props & ToggleVariantProps): import("react").JSX.Element;
export { Toggle, toggleVariants, type ToggleVariantProps };
