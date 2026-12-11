import { Hero } from "@/components/landing/hero";
import { Marquee } from "@/components/landing/marquee";
import { About, Faq, Features, Fees, FinalCta, HowItWorks } from "@/components/landing/sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Marquee />
      <About />
      <HowItWorks />
      <Features />
      <Fees />
      <Faq />
      <FinalCta />
    </>
  );
}
