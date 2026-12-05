import { LandingSections } from "@/components/landing/landing-sections";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";

export const metadata = {
  title: "cogni — AI customer support",
  description:
    "AI customer support grounded in your knowledge, with a branded widget and shared inbox for human handoff.",
};

export default function HomePage() {
  return (
    <main className="light bg-background text-foreground">
      <Navbar />
      <LandingSections />
      <Footer />
    </main>
  );
}
