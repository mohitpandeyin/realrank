import { z } from "zod";
import { maxPhotos } from "./photo-limits";

const uniqueIds = z
  .array(z.uuid())
  .max(maxPhotos)
  .refine((ids) => new Set(ids).size === ids.length);
export const projectPhotoPlan = z
  .object({
    previous: uniqueIds,
    order: uniqueIds,
    uploads: uniqueIds,
  })
  .refine(
    ({ previous, order, uploads }) =>
      uploads.every((id) => order.includes(id) && !previous.includes(id)) &&
      order.every((id) => previous.includes(id) || uploads.includes(id)),
  );

export type ProjectPhotoPlan = z.infer<typeof projectPhotoPlan>;
export type PreparedProjectPhoto = { id: string; key: string; width: number; height: number };
