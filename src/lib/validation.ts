import { z } from "zod";

/** Same rule as the API: 3 to 30 chars, letters, numbers, space, _ . - */
export const displayNameSchema = z
  .string()
  .trim()
  .min(3, "Mínimo de 3 caracteres")
  .max(30, "Máximo de 30 caracteres")
  .regex(/^[\p{L}\p{N}_.-]+( [\p{L}\p{N}_.-]+)*$/u, "Use letras, números, espaço, _ . ou -");

/** Page address, same rule as the API: 3 to 30 chars, a-z, 0-9 and -, with no hyphen at the ends or repeated. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Mínimo de 3 caracteres")
  .max(30, "Máximo de 30 caracteres")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use letras minúsculas sem acento, números e hifens (sem hífen no início, no fim ou dois seguidos)");

export const passwordSchema = z
  .string()
  .min(10, "A senha precisa ter pelo menos 10 caracteres")
  .max(64, "Máximo de 64 caracteres");
