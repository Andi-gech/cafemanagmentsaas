import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, "Name must be at least 1 character").max(100),
  image: z.string().url("Invalid image URL").optional().or(z.literal("")),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
