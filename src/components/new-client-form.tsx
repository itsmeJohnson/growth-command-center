"use client";

import { useActionState } from "react";
import { createClientAction, type CreateClientState } from "@/lib/actions/clients";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select } from "@/components/ui/misc";
import { SERVICE_META, ALL_SERVICES, ADDON_SERVICES } from "@/lib/rbac";
import type { ServiceType } from "@prisma/client";

interface PackageOption {
  tier: string;
  name: string;
  priceInr: number;
  includedServices: ServiceType[];
}

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-xs text-danger">{msg}</p>;
}

export function NewClientForm({ packages }: { packages: PackageOption[] }) {
  const [state, action, pending] = useActionState<CreateClientState, FormData>(createClientAction, {});
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-6">
      {state.error && (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>
      )}

      <Card className="p-6">
        <h3 className="mb-4 text-sm font-semibold">1 · Client details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="name">Client name *</Label>
            <Input id="name" name="name" placeholder="MindCreed" required />
            <FieldError msg={fe.name} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="industry">Industry</Label>
            <Input id="industry" name="industry" placeholder="Education / Admissions Consultancy" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="website">Website</Label>
            <Input id="website" name="website" type="url" placeholder="https://example.com" />
            <FieldError msg={fe.website} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="locations">Target locations</Label>
            <Input id="locations" name="locations" placeholder="Bangalore, Karnataka" />
            <p className="text-xs text-muted-foreground">Comma-separated.</p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="goals">Business goals</Label>
            <Textarea id="goals" name="goals" placeholder="Grow qualified admission enquiries from organic search." />
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="mb-1 text-sm font-semibold">2 · Package</h3>
        <p className="mb-4 text-xs text-muted-foreground">
          Package-included services are enabled automatically. You can add more below.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {packages.map((p, i) => (
            <label
              key={p.tier}
              className="flex cursor-pointer flex-col rounded-lg border border-border p-4 transition-colors has-[:checked]:border-accent has-[:checked]:ring-1 has-[:checked]:ring-accent"
            >
              <input
                type="radio"
                name="packageTier"
                value={p.tier}
                defaultChecked={i === 0}
                className="sr-only"
              />
              <span className="text-sm font-semibold">{p.name}</span>
              <span className="mt-1 text-lg font-bold">
                ₹{p.priceInr.toLocaleString("en-IN")}
                <span className="text-xs font-normal text-muted-foreground">/mo</span>
              </span>
              <span className="mt-2 text-xs text-muted-foreground">{p.includedServices.length} services included</span>
            </label>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="mb-1 text-sm font-semibold">3 · Additional services</h3>
        <p className="mb-4 text-xs text-muted-foreground">
          Optional add-ons beyond the package. ASO and Paid Ads are always add-ons and never auto-included.
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_SERVICES.map((s) => (
            <label key={s} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
              <input type="checkbox" name="services" value={s} className="h-4 w-4" />
              <span>{SERVICE_META[s].short}</span>
              {ADDON_SERVICES.includes(s) && (
                <span className="ml-auto rounded bg-secondary px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                  add-on
                </span>
              )}
            </label>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="mb-4 text-sm font-semibold">4 · Client admin login</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="adminName">Full name *</Label>
            <Input id="adminName" name="adminName" required />
            <FieldError msg={fe.adminName} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="primaryContact">Primary contact</Label>
            <Input id="primaryContact" name="primaryContact" placeholder="Point of contact" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adminEmail">Login email *</Label>
            <Input id="adminEmail" name="adminEmail" type="email" required />
            <FieldError msg={fe.adminEmail} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contactEmail">Contact email *</Label>
            <Input id="contactEmail" name="contactEmail" type="email" required />
            <FieldError msg={fe.contactEmail} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contactPhone">Contact phone</Label>
            <Input id="contactPhone" name="contactPhone" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adminPassword">Temporary password *</Label>
            <Input id="adminPassword" name="adminPassword" type="text" placeholder="Min 8 characters" required />
            <FieldError msg={fe.adminPassword} />
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <label className="flex items-center gap-3">
          <input type="checkbox" name="isDemo" className="h-4 w-4" />
          <div>
            <p className="text-sm font-medium">Mark as DEMO client</p>
            <p className="text-xs text-muted-foreground">
              Every page will show a clear “DEMO DATA — NOT ACTUAL CLIENT PERFORMANCE” banner.
            </p>
          </div>
        </label>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Creating…" : "Create client"}
        </Button>
      </div>
    </form>
  );
}
