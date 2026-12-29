import { LINKS } from "@/content/site";
import { Key } from "./Key";

interface SignUpKeyProps {
  size?: "small" | "medium" | "large";
  children?: string;
}

export function SignUpKey({ size, children = "Sign up" }: SignUpKeyProps) {
  return (
    <Key href={LINKS.register} target="_blank" rel="noopener" size={size}>
      {children}
    </Key>
  );
}
