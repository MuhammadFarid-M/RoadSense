import { z } from "zod";

export const passwordRule = z.string().min(8, "Password must be at least 8 characters").max(100)
  .regex(/[A-Za-z]/, "Password needs a letter").regex(/[0-9]/, "Password needs a number");
