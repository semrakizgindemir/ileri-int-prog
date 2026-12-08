import * as repo from "./repo";

export const getEventBySlug = (slug: string) => repo.findBySlug(slug);
export const getEventsByIds = (ids: string[]) => repo.findByIds(ids);
