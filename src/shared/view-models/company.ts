import { z } from "zod";
import { GeoPoint, Id, IsoDateTime } from "./common";

export const CompanyInput = z.object({
  name: z.string().trim().min(2).max(120),
  website: z.string().url().nullable(),
  location: z.string().trim().min(2).max(160),
  services: z.array(z.string().trim().min(2).max(80)).min(1).max(20),
  searchRadiusKm: z.number().int().min(10).max(500),
  /** Optional: bekannte Koordinaten des Firmensitzes (z. B. aus einem Preset). Backend geokodiert nicht. */
  point: GeoPoint.nullable().optional(),
});
export type CompanyInput = z.infer<typeof CompanyInput>;

export const ProfileStatus = z.enum(["pending", "running", "done", "failed"]);
export type ProfileStatus = z.infer<typeof ProfileStatus>;

export const NamedPlace = z.object({ label: z.string(), point: GeoPoint.nullable() });
export type NamedPlace = z.infer<typeof NamedPlace>;

export const CompanyProfile = z.object({
  companyId: Id,
  name: z.string(),
  website: z.string().url().nullable(),
  location: NamedPlace,
  /** VORSCHLAG über README hinaus: weitere erkannte Standorte */
  locations: z.array(NamedPlace),
  services: z.array(z.string()),
  /** VORSCHLAG über README hinaus */
  specializations: z.array(z.string()),
  searchRadiusKm: z.number().int(),
  profileStatus: ProfileStatus,
  profileError: z.string().nullable(),
  /** Nutzer hat das KI-Profil bestätigt */
  confirmed: z.boolean(),
  updatedAt: IsoDateTime,
});
export type CompanyProfile = z.infer<typeof CompanyProfile>;

export const CompanyUpdate = CompanyInput.partial().extend({
  specializations: z.array(z.string()).optional(),
  confirmed: z.boolean().optional(),
});
export type CompanyUpdate = z.infer<typeof CompanyUpdate>;
