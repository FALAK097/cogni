import { useState } from "react";

import { AgencySection } from "./agency-section";
import { CapabilitiesSection } from "./capabilities-section";
import { ClosingCta } from "./closing-cta";
import { ContactSection } from "./contact-section";
import { DemoRequestDialog } from "./demo-request-dialog";
import { FaqSection } from "./faq-section";
import { FlowSection } from "./flow-section";
import { LandingFooter } from "./footer";
import { LandingHero } from "./hero";
import { HowItHelpsSection } from "./how-it-helps";
import { LandingNav } from "./landing-nav";
import { ProblemSection } from "./problem-section";
import { ProductTour } from "./product-tour";
import { TradesSection } from "./trades-section";
import { TrustSection } from "./trust-section";

export function LandingPage() {
  const [demoOpen, setDemoOpen] = useState(false);

  function openDemo() {
    setDemoOpen(true);
  }

  return (
    <div className="min-h-dvh bg-paper text-foreground">
      <LandingNav onRequestDemo={openDemo} />
      <main>
        <LandingHero onRequestDemo={openDemo} />
        <ProblemSection />
        <FlowSection />
        <ProductTour />
        <HowItHelpsSection />
        <TradesSection />
        <CapabilitiesSection onRequestDemo={openDemo} />
        <AgencySection />
        <TrustSection />
        <FaqSection />
        <ContactSection />
        <ClosingCta onRequestDemo={openDemo} />
      </main>
      <LandingFooter />
      <DemoRequestDialog open={demoOpen} onOpenChange={setDemoOpen} />
    </div>
  );
}
