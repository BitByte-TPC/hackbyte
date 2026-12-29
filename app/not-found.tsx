import type { Metadata } from "next";
import { Greeting } from "@/components/Greeting";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return <Greeting>This page is gone. He is still here.</Greeting>;
}
