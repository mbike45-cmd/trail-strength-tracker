import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";

import { type Tone, useTone } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Text } from "./Text";

interface ButtonProps extends Omit<PressableProps, "style"> {
  // Use tinted for secondary actions, not outline.
  variant?: "default" | "tinted" | "ghost";
  // The area of the app the action belongs to; without it the button takes the app's accent.
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
  children: string;
}

const baseStyles = "min-h-[44px] items-center justify-center rounded-control px-4 py-3";

// Tinted pressed state stops at 18% in dark mode: the label falls under 4.5:1 on a card beyond that.
const variantStyles = {
  default: "bg-primary active:bg-primary/90",
  tinted: "bg-primary/15 active:bg-primary/20 dark:active:bg-primary/[0.18]",
  ghost: "active:bg-secondary",
};

const textVariantStyles = {
  default: "font-semibold text-primary-foreground",
  tinted: "font-semibold text-primary",
  ghost: "text-primary",
};

function TonedButton({ variant = "default", tone, children, className, style, ...props }: ButtonProps & { tone: Tone }) {
  const t = useTone(tone);
  const fill = variant === "default" ? t.fill : variant === "tinted" ? t.soft : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      className={cn(baseStyles, variant === "ghost" ? "active:bg-secondary" : "active:opacity-80", className)}
      style={[{ backgroundColor: fill }, style]}
      {...props}
    >
      <Text className={variant === "ghost" ? undefined : "font-semibold"} style={{ color: variant === "default" ? t.ink : t.text }}>
        {children}
      </Text>
    </Pressable>
  );
}

export function Button({ variant = "default", tone, children, className, ...props }: ButtonProps) {
  if (tone) {
    return (
      <TonedButton variant={variant} tone={tone} className={className} {...props}>
        {children}
      </TonedButton>
    );
  }
  return (
    <Pressable accessibilityRole="button" className={cn(baseStyles, variantStyles[variant], className)} {...props}>
      <Text className={textVariantStyles[variant]}>{children}</Text>
    </Pressable>
  );
}
