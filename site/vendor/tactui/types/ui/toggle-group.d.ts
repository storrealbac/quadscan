import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import * as React from "react";
import type { ToggleVariantProps } from "./toggle";
type ToggleGroupContextValue = ToggleVariantProps & {
    spacing?: number;
    orientation?: "horizontal" | "vertical";
};
declare function ToggleGroup({ className, variant, size, spacing, orientation, children, ...props }: ToggleGroupPrimitive.Props & ToggleGroupContextValue): React.JSX.Element;
declare function ToggleGroupItem({ className, children, variant, size, ...props }: TogglePrimitive.Props & ToggleVariantProps): React.JSX.Element;
export { ToggleGroup, ToggleGroupItem };
