import type * as React from "react";
import { Label } from "./label";
declare function FieldSet({ className, ...props }: React.ComponentProps<"fieldset">): React.JSX.Element;
declare function FieldLegend({ className, variant, ...props }: React.ComponentProps<"legend"> & {
    variant?: "legend" | "label";
}): React.JSX.Element;
declare function FieldGroup({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
type FieldOrientation = "vertical" | "horizontal" | "responsive";
declare function Field({ className, orientation, ...props }: React.ComponentProps<"div"> & {
    orientation?: FieldOrientation | null;
}): React.JSX.Element;
declare function FieldContent({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>): React.JSX.Element;
declare function FieldTitle({ className, ...props }: React.ComponentProps<"div">): React.JSX.Element;
declare function FieldDescription({ className, ...props }: React.ComponentProps<"p">): React.JSX.Element;
declare function FieldSeparator({ children, className, ...props }: React.ComponentProps<"div"> & {
    children?: React.ReactNode;
}): React.JSX.Element;
declare function FieldError({ className, children, errors, ...props }: React.ComponentProps<"div"> & {
    errors?: Array<{
        message?: string;
    } | undefined>;
}): React.JSX.Element | null;
export { Field, FieldLabel, FieldDescription, FieldError, FieldGroup, FieldLegend, FieldSeparator, FieldSet, FieldContent, FieldTitle, };
