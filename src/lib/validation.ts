import { z } from "zod";

/** Same rule as the API: 3 to 30 chars, letters, numbers, space, _ . - */
export const displayNameSchema = z
  .string()
  .trim()
  .min(3, "Mínimo de 3 caracteres")
  .max(30, "Máximo de 30 caracteres")
  .regex(/^[\p{L}\p{N}_.-]+( [\p{L}\p{N}_.-]+)*$/u, "Use letras, números, espaço, _ . ou -");

/** Page address: 3 to 30 chars, a-z, 0-9 and -. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Mínimo de 3 caracteres")
  .max(30, "Máximo de 30 caracteres")
  .regex(/^[a-z0-9-]+$/, "Use apenas letras minúsculas, números e -");

export const passwordSchema = z
  .string()
  .min(10, "A senha precisa ter pelo menos 10 caracteres")
  .max(64, "Máximo de 64 caracteres");
