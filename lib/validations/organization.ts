import { z } from "zod";

const roleEnum = z.enum([
  "owner",
  "manager",
  "reception",
  "cashier",
  "kitchen",
  "admin",
  "member",
]);

export const inviteMemberSchema = z.object({
  organizationId: z.string().min(1, "Organization ID is required"),
  email: z.string().trim().email("Invalid email address"),
  role: roleEnum.optional().default("cashier"),
  roles: z.array(roleEnum).min(1).optional(),
});

export const updateCustomizationSchema = z.object({
  organizationId: z.string().optional(),
  name: z.string().trim().min(1).max(100).optional(),
  logo: z.string().trim().max(1000).optional(),
  themeColor: z.string().regex(/^#([0-9a-fA-F]{3}){1,2}$/, "Invalid hex color").optional(),
  secondaryColor: z.string().regex(/^#([0-9a-fA-F]{3}){1,2}$/, "Invalid hex color").optional(),
  themeMode: z.enum(["dark", "light", "system"]).optional(),
  tagline: z.string().trim().max(200).optional(),
  managerPin: z.string().trim().regex(/^\d{4,6}$/, "Manager PIN must be 4 to 6 digits").optional().or(z.literal("")),
  openingTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Opening time must be in HH:mm format").optional().or(z.literal("")),
  closingTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Closing time must be in HH:mm format").optional().or(z.literal("")),
  menuBgColor: z.string().optional(),
  menuBgColorLight: z.string().optional(),
  menuBgOpacity: z.number().min(0).max(100).optional(),
  menuBgPattern: z.string().optional(),
  menuPatternCount: z.number().min(2).max(300).optional(),
});


export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  slug: z
    .string()
    .trim()
    .min(2, "Slug must be at least 2 characters")
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens")
    .optional(),
});

export const updateMemberRoleSchema = z.object({
  organizationId: z.string().min(1, "Organization ID is required"),
  memberId: z.string().min(1, "Member ID is required"),
  action: z.enum(["change_role", "transfer_ownership"]),
  newRole: roleEnum.optional(),
  newRoles: z.array(roleEnum).min(1).optional(),
});
