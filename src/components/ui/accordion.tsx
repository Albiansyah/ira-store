"use client";

import * as React from "react";
import { Accordion as Primitive } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const Accordion = Primitive.Root;

function AccordionItem({ className, ...props }: React.ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item data-slot="accordion-item" className={cn("border-b border-border last:border-b-0", className)} {...props} />;
}

function AccordionTrigger({ className, children, ...props }: React.ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Header>
    <Primitive.Trigger data-slot="accordion-trigger" className={cn("flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-base font-medium hover:bg-muted [&[data-state=open]>svg:last-child]:rotate-180", className)} {...props}>
      <span className="min-w-0">{children}</span>
      <ChevronDown size={18} className="shrink-0 transition-transform" aria-hidden="true" />
    </Primitive.Trigger>
  </Primitive.Header>;
}

function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content data-slot="accordion-content" className="overflow-hidden data-[state=closed]:animate-[accordion-up_160ms_ease-out] data-[state=open]:animate-[accordion-down_160ms_ease-out]" {...props}>
    <div className={cn("px-2 pb-3 pt-1", className)}>{children}</div>
  </Primitive.Content>;
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
