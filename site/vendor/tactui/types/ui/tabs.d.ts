import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
type TabsListVariantProps = {
    variant?: "default" | "line" | null;
};
declare function tabsListVariants({ variant, className, }?: TabsListVariantProps & {
    className?: string;
}): string;
declare function Tabs({ className, orientation, ...props }: TabsPrimitive.Root.Props): import("react").JSX.Element;
declare function TabsList({ className, variant, ...props }: TabsPrimitive.List.Props & TabsListVariantProps): import("react").JSX.Element;
declare function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props): import("react").JSX.Element;
declare function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props): import("react").JSX.Element;
export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
