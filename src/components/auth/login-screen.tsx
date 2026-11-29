"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { Layers, Monitor, Sparkles } from "lucide-react";
import { AccountForm } from "@/components/auth/account-form";
import { Brand, GradientWaves } from "@/components/ui/brand";
import { IconTile } from "@/components/ui/primitives";

const features = [
  {
    icon: Layers,
    tone: "purple",
    title: "Evidence-grounded investigations",
    description: "Get answers with data, citations, and clear reasoning.",
  },
  {
    icon: Sparkles,
    tone: "blue",
    title: "Actionable business insights",
    description: "Spot risks, uncover opportunities, and know what to do next.",
  },
  {
    icon: Monitor,
    tone: "teal",
    title: "A fictional workspace, ready to explore",
    description: "Try BizBrain AI with realistic, pre-built business data.",
  },
] as const;

export function LoginScreen() {
  return (
    <main
      className={cn(
        "relative isolate min-h-svh grid grid-cols-[minmax(0,_1.42fr)_minmax(390px,_1fr)] items-center gap-[5vw] pt-13.5 px-[max(5.5vw,_30px)] pb-10.5 overflow-hidden bg-[#fafaff] bg-(image:--background-image-login-page)",
        "max-xl:gap-[4vw] max-xl:py-10 max-xl:px-[4.5vw] max-xl:grid-cols-[minmax(0,_1.25fr)_minmax(360px,_1fr)]",
        "max-lg:py-9.5 max-lg:px-8.75 max-lg:gap-8.5 max-lg:grid-cols-[1fr_1fr]",
        "max-md:flex max-md:flex-col max-md:pt-7.5 max-md:px-6.25 max-md:pb-10 max-md:gap-8.5 max-md:overflow-hidden",
        "max-sm:pt-6.5 max-sm:px-5.25 max-sm:pb-8.5 max-sm:gap-7.75",
      )}
    >
      <div
        className={cn(
          "absolute -z-1 w-225 h-155 -top-107.5 left-[27%] [transform:rotate(-35deg)] rounded-[40%] bg-(image:--background-image-login-top-glow) blur-[3px] opacity-60",
          "max-md:-left-10 max-md:-top-117.5",
        )}
        aria-hidden="true"
      />
      <GradientWaves
        className={cn(
          "-z-1 w-105 h-53.75 bottom-0 -left-15 opacity-67",
          "max-md:w-75 max-md:h-42.5 max-md:opacity-55",
        )}
      />
      <GradientWaves
        className={cn(
          "-z-1 w-120 h-53.75 -bottom-20 -right-25 [transform:scaleX(-1)] opacity-65",
          "max-md:w-75 max-md:h-45 max-md:-bottom-12.5 max-md:-right-25",
        )}
      />
      <section
        className={cn(
          "relative self-center min-w-0 max-w-205",
          "max-md:w-full max-md:max-w-142.5",
        )}
      >
        <Brand large />
        <div
          className={cn(
            "mt-8 mr-0 mb-7.25 ml-2",
            "[&_h1>span]:relative [&_h1>span]:inline-block",
            "[&_h1_svg]:absolute [&_h1_svg]:w-[330%] [&_h1_svg]:max-w-none [&_h1_svg]:-right-2 [&_h1_svg]:-bottom-4.25 [&_h1_svg]:h-3.5",
            "[&>p:last-child]:mt-6.75 [&>p:last-child]:text-[#60617b] [&>p:last-child]:text-[length:clamp(17px,_1.5vw,_24px)] [&>p:last-child]:leading-[1.5] [&>p:last-child]:max-w-152.5 [&>p:last-child]:tracking-[-0.35px]",
            "max-xl:[&>p:last-child]:text-[18px]",
            "max-lg:ml-0",
            "max-lg:[&>p:last-child]:text-[16px]",
            "max-md:mt-8.5 max-md:mx-0 max-md:mb-7",
            "max-md:[&>p:last-child]:text-[17px] max-md:[&>p:last-child]:max-w-125 max-md:[&>p:last-child]:mt-6.25",
            "max-md:[&_h1_svg]:-bottom-3.25 max-md:[&_h1_svg]:w-[205%] max-md:[&_h1_svg]:h-2.75",
            "max-sm:[&>p:last-child]:text-[16px]",
          )}
        >
          <p className="hidden">YOUR BUSINESS. A CLEARER PICTURE.</p>
          <h1 className="text-[length:clamp(40px,_4.05vw,_66px)] font-[780] leading-[1.13] tracking-[-2.7px] text-[#090a1b] max-w-170 max-xl:text-[45px] max-xl:tracking-[-2px] max-lg:text-[39px] max-lg:tracking-[-1.8px] max-md:text-[length:clamp(39px,_7vw,_53px)] max-md:tracking-[-2px] max-md:max-w-137.5 max-md:leading-[1.13] max-sm:text-[42px] max-sm:max-w-90">
            Understand your
            <br className="max-lg:hidden" /> business with{" "}
            <span>
              AI
              <svg viewBox="0 0 230 14" fill="none" aria-hidden="true">
                <path
                  d="M3 11C62-1 175-1 227 10"
                  stroke="url(#underline)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="underline">
                    <stop stopColor="#bf80ff" />
                    <stop offset=".55" stopColor="#8f8bff" />
                    <stop offset="1" stopColor="#65e5e3" />
                  </linearGradient>
                </defs>
              </svg>
            </span>
          </h1>
          <p>
            Ask about orders. Inspect the evidence. Save what you learn in your
            own AI workspace.
          </p>
        </div>
        <Link
          href="/demo/overview"
          className={cn(
            "block relative mt-6.75 p-1.5 bg-[#ffffffc7] border border-white rounded-[18px] shadow-product-preview [transform:rotate(-0.6deg)]",
            "[&>img]:block [&>img]:w-full [&>img]:h-auto [&>img]:aspect-[2.2] [&>img]:object-cover [&>img]:object-top [&>img]:rounded-[12px]",
            "[&:hover_[data-slot=preview-link]]:opacity-100",
            "[&:focus-visible_[data-slot=preview-link]]:opacity-100",
            "max-md:mt-7.25 max-md:rounded-[13px] max-md:p-1",
            "max-md:[&>img]:rounded-[10px]",
            "max-sm:[&>img]:aspect-[1.6]",
          )}
          aria-label="Explore the BizBrain AI demo dashboard"
        >
          <div className="absolute [inset:-10px_-8px_17px_12px] rounded-[24px] bg-(image:--background-image-preview-glow) -z-1 [transform:rotate(-2deg)]" />
          <Image
            src="/images/workspace-preview.png"
            width={1440}
            height={1019}
            alt="BizBrain AI business overview with revenue charts, sample findings, and recent investigations"
            priority
            sizes="(max-width: 760px) 90vw, 52vw"
          />
          <span
            data-slot="preview-link"
            className="absolute right-3.75 bottom-3.75 flex items-center gap-1.25 py-1.75 px-2.75 rounded-[6px] bg-white shadow-preview-link text-[#6c3bd1] text-[10px] opacity-0 [transition:opacity_0.2s]"
          >
            Take a closer look <ArrowUpRightIcon />
          </span>
        </Link>
        <div
          className={cn(
            "grid gap-3.25 mt-7.25 mx-0 mb-0 pl-[clamp(20px,_8.5vw,_145px)]",
            "[&>div]:flex [&>div]:items-center [&>div]:gap-4.5",
            "[&_[data-slot=icon-tile]]:w-10.75 [&_[data-slot=icon-tile]]:h-10.75 [&_[data-slot=icon-tile]]:border [&_[data-slot=icon-tile]]:border-[#b9a1f233] [&_[data-slot=icon-tile]]:shadow-feature-icon",
            "[&_h2]:text-[15px] [&_h2]:font-[710] [&_h2]:tracking-[-0.3px]",
            "[&_p]:text-[12px] [&_p]:text-[#62617b] [&_p]:mt-1 [&_p]:leading-[1.45]",
            "max-xl:pl-5",
            "max-xl:[&_h2]:text-[13px]",
            "max-xl:[&_p]:text-[11px]",
            "max-lg:pl-0 max-lg:gap-4.25",
            "max-lg:[&>div]:gap-2.75",
            "max-lg:[&_h2]:text-[12px]",
            "max-lg:[&_p]:text-[10px]",
            "max-lg:[&_[data-slot=icon-tile]]:w-9.25 max-lg:[&_[data-slot=icon-tile]]:h-9.25",
            "max-md:hidden",
          )}
        >
          {features.map((feature) => (
            <div key={feature.title}>
              <IconTile icon={feature.icon} tone={feature.tone} />
              <div>
                <h2>{feature.title}</h2>
                <p>{feature.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section
        className={cn(
          "w-full max-w-130 justify-self-end p-8 border border-white rounded-[25px] bg-[#ffffffc4] shadow-auth-card",
          "max-xl:p-6.5",
          "max-lg:p-5.75",
          "max-md:w-full max-md:max-w-142.5 max-md:p-6.5 max-md:rounded-[21px]",
          "max-sm:py-5.75 max-sm:px-5",
        )}
        aria-label="Welcome to BizBrain AI"
      >
        <AccountForm />
      </section>
    </main>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M7 17 17 7M7 7h10v10" />
    </svg>
  );
}
